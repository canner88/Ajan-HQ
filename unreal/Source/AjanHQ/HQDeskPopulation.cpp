#include "HQDeskPopulation.h"
#include "HQPilotIdentityPresenter.h"
#include "Animation/AnimSequence.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"

namespace
{
const EHQCharacterPilotModel ModelOrder[]={
    EHQCharacterPilotModel::Elif, EHQCharacterPilotModel::Aisha, EHQCharacterPilotModel::Daniel,
    EHQCharacterPilotModel::Kenji, EHQCharacterPilotModel::Andre, EHQCharacterPilotModel::Arjun,
    EHQCharacterPilotModel::Emma, EHQCharacterPilotModel::Leo, EHQCharacterPilotModel::Mei, EHQCharacterPilotModel::Olivia
};
const TCHAR* Contacts[]={TEXT("Hips"),TEXT("LeftFoot"),TEXT("RightFoot"),TEXT("LeftToeBase"),TEXT("RightToeBase"),
    TEXT("LeftHand"),TEXT("RightHand"),TEXT("LeftForeArm"),TEXT("RightForeArm")};
int32 FailureKey(int32 Seat,EHQCharacterPilotModel Model){return Seat*256+static_cast<int32>(Model);}
FString VisualName(EHQCharacterPilotModel Model)
{
    return Model==EHQCharacterPilotModel::Elif?TEXT("Sophia base / sim."):AHQCharacterPilot::PilotFallbackName(Model)+TEXT(" / sim.");
}
}

AHQDeskPopulation::AHQDeskPopulation()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.TickInterval=.5f;
}
bool AHQDeskPopulation::Preflight(EHQCharacterPilotModel Model)
{
    FString Id,MeshPath,WalkPath;
    if(!AHQCharacterPilot::ResolvePilotAssets(Model,Id,MeshPath,WalkPath)||!WalkPath.Contains(TEXT("_OriginalWalk_InPlace")))return false;
    const FString TypingPath=WalkPath.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalSeatedTyping"),ESearchCase::CaseSensitive);
    const FString IdlePath=WalkPath.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalSeatedIdle"),ESearchCase::CaseSensitive);
    const USkeletalMesh* Mesh=LoadObject<USkeletalMesh>(nullptr,*MeshPath);
    const UAnimSequence* Typing=LoadObject<UAnimSequence>(nullptr,*TypingPath);
    const UAnimSequence* Idle=LoadObject<UAnimSequence>(nullptr,*IdlePath);
    if(!Mesh||!Mesh->GetSkeleton()||!Typing||!Idle||Typing->GetSkeleton()!=Mesh->GetSkeleton()||
       Idle->GetSkeleton()!=Mesh->GetSkeleton()||Mesh->GetRefSkeleton().GetNum()!=81||
       !FMath::IsNearlyEqual(Typing->GetPlayLength(),4.f,.04f)||!FMath::IsNearlyEqual(Idle->GetPlayLength(),4.f,.04f))return false;
    for(const TCHAR* Suffix:Contacts)
    {
        int32 Count=0;
        for(int32 I=0;I<Mesh->GetRefSkeleton().GetNum();++I)
            if(Mesh->GetRefSkeleton().GetBoneName(I).ToString().EndsWith(Suffix,ESearchCase::IgnoreCase))++Count;
        if(Count!=1)return false;
    }
    return true;
}
void AHQDeskPopulation::Connect(AHQSnapshotBridge* InBridge,const TArray<int32>& InAvailableSeats,bool bOfflineVisuals)
{
    if(Bridge.IsValid())Bridge->OnSnapshotChanged.RemoveDynamic(this,&AHQDeskPopulation::Refresh);
    ClearSeats();ValidatedModels.Reset();AvailableSeats.Reset();FailedSeatModels.Reset();
    LastSelection=FHQDeskRosterSelection();SpawnFailed=0;Bridge=InBridge;bOfflineFallback=bOfflineVisuals;
    for(int32 Seat:InAvailableSeats)if(Seat>=0&&Seat<=11)AvailableSeats.AddUnique(Seat);
    AvailableSeats.Sort();if(AvailableSeats.Num()>11)AvailableSeats.SetNum(11);
    for(EHQCharacterPilotModel Model:ModelOrder)if(Preflight(Model))ValidatedModels.Add(Model);
    UE_LOG(LogTemp,Display,TEXT("HQ_DESK_POPULATION preflight models=%d seats=%d"),ValidatedModels.Num(),AvailableSeats.Num());
    if(Bridge.IsValid())Bridge->OnSnapshotChanged.AddDynamic(this,&AHQDeskPopulation::Refresh);
    Refresh();
}
bool AHQDeskPopulation::Fresh(FDateTime Now) const
{
    const AHQSnapshotBridge* B=Bridge.Get();
    if(!B||!B->bAgentsConnected||B->AgentHealth!=EHQSnapshotHealth::Live)return false;
    const double Age=(Now-B->AgentObservedUtc).GetTotalSeconds(), FetchAge=(Now-B->LastAgentFetchUtc).GetTotalSeconds();
    return Age>=-1.0&&Age<=30.0&&FetchAge>=-1.0&&FetchAge<=15.0;
}
AHQSeatedPreview* AHQDeskPopulation::SpawnSeat(const FHQDeskRosterEntry& Entry)
{
    UWorld* World=GetWorld();
    if(!World||FailedSeatModels.Contains(FailureKey(Entry.SeatIndex,Entry.Model)))return nullptr;
    const FTransform Transform(FRotator::ZeroRotator,AHQSeatedPreview::SeatFloorOrigin(Entry.SeatIndex));
    AHQSeatedPreview* Actor=World->SpawnActorDeferred<AHQSeatedPreview>(AHQSeatedPreview::StaticClass(),Transform,this,nullptr,ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
    if(Actor&&Actor->ConfigureSeatForModel(Entry.SeatIndex,Entry.Model,false))
    {
        Actor->FinishSpawning(Transform);
        if(Actor->GetSeatedDiagnostics().bReady)return Actor;
    }
    if(IsValid(Actor))Actor->Destroy();
    FailedSeatModels.Add(FailureKey(Entry.SeatIndex,Entry.Model));return nullptr;
}
void AHQDeskPopulation::Reconcile(const TArray<FHQDeskRosterEntry>& Desired,FDateTime ObservedUtc)
{
    SpawnFailed=0;
    TSet<int32> DesiredSeats;
    TMap<EHQCharacterPilotModel,int32> ModelOrdinals;
    for(const FHQDeskRosterEntry& Entry:Desired)
    {
        if(!AvailableSeats.Contains(Entry.SeatIndex)||!ValidatedModels.Contains(Entry.Model)||DesiredSeats.Contains(Entry.SeatIndex))continue;
        DesiredSeats.Add(Entry.SeatIndex);
        const int32 WardrobeOrdinal=ModelOrdinals.FindOrAdd(Entry.Model)++;
        AHQSeatedPreview* Existing=SeatActors.FindRef(Entry.SeatIndex).Get();
        const FHQDeskRosterEntry* Prior=SeatEntries.Find(Entry.SeatIndex);
        if(IsValid(Existing)&&(!Prior||Prior->Model!=Entry.Model||!Existing->GetSeatedDiagnostics().bReady))
        {
            Existing->Destroy();Existing=nullptr;SeatActors.Remove(Entry.SeatIndex);SeatEntries.Remove(Entry.SeatIndex);
        }
        if(!IsValid(Existing))Existing=SpawnSeat(Entry);
        if(!IsValid(Existing)){++SpawnFailed;SeatActors.Remove(Entry.SeatIndex);SeatEntries.Remove(Entry.SeatIndex);continue;}
        SeatActors.Add(Entry.SeatIndex,Existing);SeatEntries.Add(Entry.SeatIndex,Entry);
        Existing->ApplyWardrobeVariant(WardrobeOrdinal);
        Existing->SetObservedPhase(Entry.ObservedPhase,Entry.bLiveProfile,ObservedUtc,Entry.DisplayName);
    }
    TArray<int32> Keys;SeatActors.GetKeys(Keys);
    for(int32 Key:Keys)if(!DesiredSeats.Contains(Key))
    {
        if(AHQSeatedPreview* Existing=SeatActors.FindRef(Key).Get();IsValid(Existing))Existing->Destroy();
        SeatActors.Remove(Key);SeatEntries.Remove(Key);
    }
}
void AHQDeskPopulation::Refresh()
{
    if(bRefreshing)return;
    TGuardValue<bool> Guard(bRefreshing,true);
    const FDateTime Now=FDateTime::UtcNow();const AHQSnapshotBridge* B=Bridge.Get();
    const bool Live=Fresh(Now);
    if(Live)
    {
        LastSelection=FHQDeskRoster::SelectDeskRoster(B->Agents,true,B->AgentObservedUtc,Now,ValidatedModels,AvailableSeats);
        Reconcile(LastSelection.Entries,B->AgentObservedUtc);
    }
    else
    {
        LastSelection=FHQDeskRosterSelection();
        // Always clear identity and typing first, even when the offline mode reuses actors.
        for(auto& Pair:SeatActors)if(IsValid(Pair.Value.Get()))
            Pair.Value->SetObservedPhase(TEXT("unknown"),false,FDateTime(),FString());
        for(auto& Pair:SeatEntries)
        {
            Pair.Value.bLiveProfile=false;Pair.Value.ObservedPhase=TEXT("unknown");Pair.Value.DisplayName=VisualName(Pair.Value.Model);
        }
        if(bOfflineFallback)
        {
            TArray<FHQDeskRosterEntry> Offline;
            TArray<EHQCharacterPilotModel> Bases=ValidatedModels;
            if(ValidatedModels.Contains(EHQCharacterPilotModel::Elif))Bases.Add(EHQCharacterPilotModel::Elif);
            for(int32 I=0;I<FMath::Min(Bases.Num(),AvailableSeats.Num());++I)
            {
                FHQDeskRosterEntry E;E.SeatIndex=AvailableSeats[I];E.Model=Bases[I];E.DisplayName=VisualName(E.Model);
                E.bSophiaBase=E.Model==EHQCharacterPilotModel::Elif;Offline.Add(E);
            }
            Reconcile(Offline,FDateTime());
        }
    }
    bLastFresh=Live;
}
void AHQDeskPopulation::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if(Fresh(FDateTime::UtcNow())!=bLastFresh)Refresh();
}
TArray<int32> AHQDeskPopulation::GetOccupiedSeats() const
{
    TArray<int32> Out;
    for(const auto& Pair:SeatActors)if(IsValid(Pair.Value.Get())&&Pair.Value->GetSeatedDiagnostics().bReady)Out.Add(Pair.Key);
    Out.Sort();return Out;
}
FHQDeskPopulationDiagnostics AHQDeskPopulation::GetPopulationDiagnostics() const
{
    FHQDeskPopulationDiagnostics D;
    D.bConnected=Fresh(FDateTime::UtcNow())&&LastSelection.bConnected;
    D.bOfflineVisuals=!D.bConnected&&bOfflineFallback;D.ValidatedModels=ValidatedModels.Num();D.SpawnFailed=SpawnFailed;
    if(D.bConnected){D.StandingReserved=LastSelection.StandingReserved;D.RemainingEligible=LastSelection.RemainingEligible;
      D.MissingModels=LastSelection.MissingModel;D.MissingSeats=LastSelection.MissingSeat;}
    for(int32 Key:GetOccupiedSeats())
    {
        const FHQDeskRosterEntry* Entry=SeatEntries.Find(Key);
        const AHQSeatedPreview* Actor=SeatActors.FindRef(Key).Get();
        if(!Entry||!IsValid(Actor))continue;
        const auto M=Actor->GetSeatedDiagnostics();
        FHQDeskPopulationSeat S;S.SeatIndex=Key;S.Model=Entry->Model;S.bSophiaBase=Entry->bSophiaBase;S.bReady=M.bReady;
        S.bLiveProfile=D.bConnected&&Entry->bLiveProfile&&M.bLiveProfile;
        S.bPairValidated=M.bPairValidated;S.bTypingVisual=S.bLiveProfile&&M.bTypingVisual;
        S.DisplayName=S.bLiveProfile?Entry->DisplayName:VisualName(Entry->Model);S.ObservedPhase=S.bLiveProfile?M.ObservedPhase:TEXT("unknown");
        S.LoopsObserved=M.LoopsObserved;S.MaxActorDriftCm=M.MaxActorDriftCm;S.bWardrobeApplied=M.bWardrobeApplied;S.WardrobeVariant=M.WardrobeVariant;
        D.Seats.Add(S);++D.Ready;D.Live+=S.bLiveProfile?1:0;D.Typing+=S.bTypingVisual?1:0;D.WardrobeApplied+=S.bWardrobeApplied?1:0;
        D.LoopsObserved+=S.LoopsObserved;D.MaxActorDriftCm=FMath::Max(D.MaxActorDriftCm,S.MaxActorDriftCm);
    }
    if(D.bConnected)D.Unrendered=FMath::Max(0,D.RemainingEligible-D.Live);
    return D;
}
void AHQDeskPopulation::ClearSeats()
{
    for(auto& Pair:SeatActors)if(IsValid(Pair.Value.Get()))Pair.Value->Destroy();
    SeatActors.Reset();SeatEntries.Reset();
}
void AHQDeskPopulation::EndPlay(const EEndPlayReason::Type Reason)
{
    if(Bridge.IsValid())Bridge->OnSnapshotChanged.RemoveDynamic(this,&AHQDeskPopulation::Refresh);
    Bridge.Reset();ClearSeats();
    Super::EndPlay(Reason);
}
namespace {
const TCHAR* DeskAvatar(EHQCharacterPilotModel Model)
{
    switch(Model)
    {
    case EHQCharacterPilotModel::Elif:return TEXT("sophia_formal");
    case EHQCharacterPilotModel::Aisha:return TEXT("aisha_formal");
    case EHQCharacterPilotModel::Daniel:return TEXT("daniel_formal");
    case EHQCharacterPilotModel::Kenji:return TEXT("kenji_formal");
    case EHQCharacterPilotModel::Andre:return TEXT("andre_casual");
    case EHQCharacterPilotModel::Arjun:return TEXT("arjun_smart");
    case EHQCharacterPilotModel::Emma:return TEXT("emma_casual");
    case EHQCharacterPilotModel::Leo:return TEXT("leo_smart");
    case EHQCharacterPilotModel::Mei:return TEXT("mei_casual");
    case EHQCharacterPilotModel::Olivia:return TEXT("olivia_smart");
    default:return nullptr;
    }
}
bool ValidDeskProfileId(const FString& Id)
{
    if(Id.Len()!=24)return false;
    for(TCHAR C:Id)if(!((C>='a'&&C<='f')||(C>='0'&&C<='9')))return false;
    return true;
}
}
FString AHQDeskPopulation::ResolveDeskProfileId(const TArray<FHQAgentSnapshot>& Agents,EHQCharacterPilotModel Model,const FString& PresentedName)
{
    const TCHAR* Avatar=DeskAvatar(Model);
    if(!Avatar||Agents.Num()>20||PresentedName.IsEmpty()||PresentedName==TEXT("HQ agent"))return FString();
    TMap<FString,int32> Counts;
    for(const auto& A:Agents)if(ValidDeskProfileId(A.Id))++Counts.FindOrAdd(A.Id);
    TArray<FHQAgentSnapshot> Matches;
    for(const auto& A:Agents)
        if(A.AvatarKey==Avatar&&ValidDeskProfileId(A.Id)&&Counts.FindRef(A.Id)==1&&!A.DisplayName.IsEmpty()&&A.DisplayName!=TEXT("HQ agent"))Matches.Add(A);
    Matches.Sort([](const auto& A,const auto& B){return A.Id.Compare(B.Id,ESearchCase::CaseSensitive)<0;});
    // The standing picker reserves the first avatar match, except Sophia which is only a base.
    const int32 First=Model==EHQCharacterPilotModel::Elif?0:1;
    FString Id;
    for(int32 I=First;I<Matches.Num();++I)if(Matches[I].DisplayName.Left(64)==PresentedName)
    {
        if(!Id.IsEmpty())return FString(); // Ambiguous alias: do not direct the controller to a guessed profile.
        Id=Matches[I].Id;
    }
    return Id;
}
bool AHQDeskPopulation::PickVisibleProfile(const FVector& Eye,const FVector& Forward,FString& OutProfileId,float& OutDistance,float& OutFacing) const
{
    OutProfileId.Reset();OutDistance=0;OutFacing=0;
    const FDateTime Now=FDateTime::UtcNow();const AHQSnapshotBridge* B=Bridge.Get();
    if(!B||!Fresh(Now)||!LastSelection.bConnected)return false;
    const auto Current=FHQDeskRoster::SelectDeskRoster(B->Agents,true,B->AgentObservedUtc,Now,ValidatedModels,AvailableSeats);
    for(int32 Key:GetOccupiedSeats())
    {
        const auto* Entry=SeatEntries.Find(Key);const AHQSeatedPreview* Actor=SeatActors.FindRef(Key).Get();
        if(!Entry||!Entry->bLiveProfile||!IsValid(Actor)||!Actor->GetSeatedDiagnostics().bLiveProfile)continue;
        const auto* CurrentEntry=Current.Entries.FindByPredicate([Key](const FHQDeskRosterEntry& E){return E.SeatIndex==Key;});
        if(!CurrentEntry||CurrentEntry->Model!=Entry->Model||CurrentEntry->DisplayName!=Entry->DisplayName)continue;
        const FString Id=ResolveDeskProfileId(B->Agents,Entry->Model,Entry->DisplayName);if(Id.IsEmpty())continue;
        float Distance=0,Facing=0;
        const FVector Target=Actor->GetActorTransform().TransformPosition(FVector(14,0,115));
        if(!AHQPilotIdentityPresenter::ScoreVisibleActor(Actor,Target,Eye,Forward,Distance,Facing))continue;
        if(OutProfileId.IsEmpty()||Facing>OutFacing+.001f||(FMath::IsNearlyEqual(Facing,OutFacing,.001f)&&Distance<OutDistance))
        {OutProfileId=Id;OutDistance=Distance;OutFacing=Facing;}
    }
    return !OutProfileId.IsEmpty();
}

