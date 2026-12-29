#include "HQPilotIdentityPresenter.h"
#include "Components/TextRenderComponent.h"
#include "Components/SceneComponent.h"

namespace {
bool ValidProfileId(const FString& Id)
{
    if (Id.Len()!=24) return false;
    for (TCHAR C : Id) if (!((C>='a'&&C<='f')||(C>='0'&&C<='9'))) return false;
    return true;
}
FString PhaseLabel(const FString& Phase)
{
    if (Phase==TEXT("working")) return TEXT("Kayit: calisiyor");
    if (Phase==TEXT("idle")) return TEXT("Kayit: bosta");
    if (Phase==TEXT("waiting")) return TEXT("Kayit: bekliyor");
    return TEXT("Kayit: bilinmiyor");
}
}

AHQPilotIdentityPresenter::AHQPilotIdentityPresenter()
{
    PrimaryActorTick.bCanEverTick=false;
}

TArray<FHQPilotIdentity> AHQPilotIdentityPresenter::SelectIdentities(
    const TArray<FHQAgentSnapshot>& Agents, bool bConnected, FDateTime ObservedUtc, FDateTime NowUtc)
{
    const double Age = (NowUtc-ObservedUtc).GetTotalSeconds();
    const bool Fresh = bConnected && Age >= -1.0 && Age <= 30.0 && Agents.Num() <= 20;
    const EHQCharacterPilotModel Models[] = {EHQCharacterPilotModel::Elif,EHQCharacterPilotModel::Aisha,
        EHQCharacterPilotModel::Daniel,EHQCharacterPilotModel::Kenji,
        EHQCharacterPilotModel::Andre,EHQCharacterPilotModel::Arjun,EHQCharacterPilotModel::Emma,
        EHQCharacterPilotModel::Leo,EHQCharacterPilotModel::Mei,EHQCharacterPilotModel::Olivia};
    const TCHAR* Keys[] = {TEXT(""),TEXT("aisha_formal"),TEXT("daniel_formal"),TEXT("kenji_formal"),
        TEXT("andre_casual"),TEXT("arjun_smart"),TEXT("emma_casual"),TEXT("leo_smart"),TEXT("mei_casual"),TEXT("olivia_smart")};
    const TCHAR* Names[] = {TEXT("Elif (Gorsel pilot)"),TEXT("Aisha (Gorsel pilot)"),
        TEXT("Daniel (Gorsel pilot)"),TEXT("Kenji (Gorsel pilot)"),TEXT("Andre (Gorsel pilot)"),
        TEXT("Arjun (Gorsel pilot)"),TEXT("Emma (Gorsel pilot)"),TEXT("Leo (Gorsel pilot)"),
        TEXT("Mei (Gorsel pilot)"),TEXT("Olivia (Gorsel pilot)")};
    TArray<FHQPilotIdentity> Result;
    TSet<FString> Used;
    TMap<FString,int32> Counts;
    if (Fresh)
        for (const FHQAgentSnapshot& Agent : Agents) if (ValidProfileId(Agent.Id)) ++Counts.FindOrAdd(Agent.Id);
    static_assert(UE_ARRAY_COUNT(Models)==UE_ARRAY_COUNT(Keys) && UE_ARRAY_COUNT(Models)==UE_ARRAY_COUNT(Names));
    for (int32 I=0;I<UE_ARRAY_COUNT(Models);++I)
    {
        FHQPilotIdentity View;
        View.Model=Models[I]; View.DisplayName=Names[I];
        if (Fresh && I>0)
        {
            const FHQAgentSnapshot* Pick=nullptr;
            for (const FHQAgentSnapshot& Agent : Agents)
            {
                if (Agent.AvatarKey!=Keys[I] || !ValidProfileId(Agent.Id) || Counts.FindRef(Agent.Id)!=1 ||
                    Used.Contains(Agent.Id) || Agent.DisplayName.IsEmpty() || Agent.DisplayName==TEXT("HQ agent")) continue;
                if (!Pick || Agent.Id.Compare(Pick->Id,ESearchCase::CaseSensitive)<0) Pick=&Agent;
            }
            if (Pick)
            {
                Used.Add(Pick->Id);
                View.bLiveProfile=true; View.DisplayName=Pick->DisplayName.Left(64);
                if (Pick->Phase==TEXT("working")||Pick->Phase==TEXT("idle")||Pick->Phase==TEXT("waiting"))
                    View.ObservedPhase=Pick->Phase;
            }
        }
        Result.Add(MoveTemp(View));
    }
    return Result;
}

void AHQPilotIdentityPresenter::Connect(AHQSnapshotBridge* InBridge,
    const TArray<AHQCharacterPilot*>& InPilots, bool bWorldLabels)
{
    if (Bridge.IsValid()) Bridge->OnSnapshotChanged.RemoveDynamic(this,&AHQPilotIdentityPresenter::Refresh);
    ClearLabels(); Pilots.Reset(); Bridge=InBridge;
    TSet<EHQCharacterPilotModel> Seen;
    for (AHQCharacterPilot* Pilot : InPilots)
    {
        if (!IsValid(Pilot)||Seen.Contains(Pilot->GetPilotModel())||!Pilot->GetRootComponent()) continue;
        Seen.Add(Pilot->GetPilotModel()); Pilots.Add(Pilot);
        UTextRenderComponent* Label=nullptr;
        if (bWorldLabels)
        {
            Label=NewObject<UTextRenderComponent>(this);
            Label->SetHorizontalAlignment(EHTA_Center); Label->SetWorldSize(13.f);
            Label->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Label->SetupAttachment(Pilot->GetRootComponent());
            Label->SetRelativeLocation(FVector(0,0,120));
            Label->SetRelativeRotation(FRotator(0,180,0));
            Label->RegisterComponent();
        }
        Labels.Add(Label);
    }
    if (Bridge.IsValid()) Bridge->OnSnapshotChanged.AddDynamic(this,&AHQPilotIdentityPresenter::Refresh);
    Refresh();
}

void AHQPilotIdentityPresenter::ClearLabels()
{
    for (UTextRenderComponent* Label : Labels) if (IsValid(Label)) Label->DestroyComponent();
    Labels.Reset();
}
void AHQPilotIdentityPresenter::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Bridge.IsValid()) Bridge->OnSnapshotChanged.RemoveDynamic(this,&AHQPilotIdentityPresenter::Refresh);
    ClearLabels(); Pilots.Reset(); Bridge.Reset();
    Super::EndPlay(Reason);
}

void AHQPilotIdentityPresenter::Refresh()
{
    const AHQSnapshotBridge* B=Bridge.Get();
    const FDateTime Now=FDateTime::UtcNow();
    Identities=SelectIdentities(B?B->Agents:TArray<FHQAgentSnapshot>(),
        B&&B->bAgentsConnected&&B->AgentHealth==EHQSnapshotHealth::Live,
        B?B->AgentObservedUtc:FDateTime(),Now);
    for (int32 I=0;I<Pilots.Num();++I)
    {
        AHQCharacterPilot* Pilot=Pilots[I].Get();
        UTextRenderComponent* Label=Labels.IsValidIndex(I)?Labels[I].Get():nullptr;
        if (!IsValid(Pilot)) { if(IsValid(Label)) Label->SetVisibility(false);continue; }
        if (!IsValid(Pilot)) {Label->SetVisibility(false);continue;}
        const FHQPilotIdentity* View=Identities.FindByPredicate([Pilot](const FHQPilotIdentity& V){return V.Model==Pilot->GetPilotModel();});
        if (!View) {if(IsValid(Label))Label->SetVisibility(false);continue;}
        Pilot->SetPresentedIdentity(View->DisplayName,View->ObservedPhase,View->bLiveProfile);
        if(!IsValid(Label))continue;
        const FString Status=View->bLiveProfile?PhaseLabel(View->ObservedPhase):TEXT("Canli profil bagli degil");
        Label->SetText(FText::FromString(View->DisplayName+TEXT("\n")+Status+TEXT("\n")+View->MotionLabel));
        Label->SetTextRenderColor(View->bLiveProfile?FColor(152,217,181):FColor(186,196,211));Label->SetVisibility(true);
    }
}