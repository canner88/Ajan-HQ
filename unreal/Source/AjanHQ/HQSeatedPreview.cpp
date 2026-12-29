#include "HQSeatedPreview.h"
#include "HQWardrobeBindings.h"
#include "HQOfficeScene.h"
#include "GameFramework/PlayerController.h"
#include "Animation/AnimSequence.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Components/SceneComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/BoxComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"

namespace
{
constexpr int32 ExpectedBones=81;
// At 30fps permit one frame of importer endpoint rounding.
constexpr float ClipSeconds=4.f, ClipTolerance=.04f;
const TCHAR* BoneSuffixes[]={TEXT("Hips"),TEXT("LeftFoot"),TEXT("RightFoot"),TEXT("LeftToeBase"),
    TEXT("RightToeBase"),TEXT("LeftHand"),TEXT("RightHand"),TEXT("LeftForeArm"),TEXT("RightForeArm")};
}

AHQSeatedPreview::AHQSeatedPreview()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.TickGroup=TG_PostUpdateWork;
    SceneRoot=CreateDefaultSubobject<USceneComponent>(TEXT("SeatedFloorOrigin"));
    SetRootComponent(SceneRoot);
    Mesh=CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("SeatedCharacter"));
    Mesh->SetupAttachment(SceneRoot);
    Mesh->SetRelativeLocation(FVector::ZeroVector); // No standing sole or capsule offset.
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
    TorsoBox=CreateDefaultSubobject<UBoxComponent>(TEXT("OptionalSeatedTorso"));
    TorsoBox->SetupAttachment(SceneRoot);
    // Narrow torso envelope, confined to chair position, not a moving-pilot capsule.
    TorsoBox->SetRelativeLocation(FVector(14,0,91));
    TorsoBox->InitBoxExtent(FVector(18,20,23));
    TorsoBox->SetCollisionObjectType(ECC_WorldDynamic);
    TorsoBox->SetCollisionResponseToAllChannels(ECR_Ignore);
    TorsoBox->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
    TorsoBox->SetGenerateOverlapEvents(false);
    TorsoBox->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Label=CreateDefaultSubobject<UTextRenderComponent>(TEXT("SeatedVisualOnlyLabel"));
    Label->SetupAttachment(SceneRoot);
    Label->SetRelativeLocation(FVector(14,0,144));
    Label->SetRelativeRotation(FRotator(0,180,0));
    Label->SetHorizontalAlignment(EHTA_Center);
    Label->SetWorldSize(6.f);
    Label->SetText(FText::FromString(TEXT("Gorsel oturma pilotu / sim.")));
    Label->SetTextRenderColor(FColor(180,205,216));
    Label->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}
FVector AHQSeatedPreview::SeatFloorOrigin(int32 Index)
{
    const FVector Seat=AHQOfficeScene::AgentSeatTransform(FMath::Clamp(Index,0,11)).GetLocation();
    return FVector(Seat.X,Seat.Y,0.f);
}
bool AHQSeatedPreview::ConfigureSeat(int32 InSeatIndex,bool InEnableTorsoCollision)
{
    if (HasActorBegunPlay()||InSeatIndex<0||InSeatIndex>11) return false;
    SeatIndex=InSeatIndex; Model=EHQCharacterPilotModel::Elif; bForcedDemo=true;
    bEnableTorsoCollision=InEnableTorsoCollision;
    return true;
}
bool AHQSeatedPreview::ConfigureSeatForModel(int32 InSeatIndex,EHQCharacterPilotModel InModel,bool InEnableTorsoCollision)
{
    FString Id,MeshPath,WalkPath;
    if(HasActorBegunPlay()||InSeatIndex<0||InSeatIndex>11||!AHQCharacterPilot::ResolvePilotAssets(InModel,Id,MeshPath,WalkPath))return false;
    SeatIndex=InSeatIndex;Model=InModel;bForcedDemo=false;bEnableTorsoCollision=InEnableTorsoCollision;
    return true;
}
namespace
{
bool FreshObservation(bool Live,FDateTime Observed,FDateTime Now)
{
    const double Age=(Now-Observed).GetTotalSeconds();return Live&&Age>=-1.0&&Age<=30.0;
}
FString SafeName(const FString& Name)
{
    if(Name.Contains(TEXT("://"))||Name.Contains(TEXT("Bearer "))||Name.Contains(TEXT("sk-"))||Name.Contains(TEXT("ghp_")))return FString();
    FString Out;for(TCHAR C:Name){if(Out.Len()>=40)break;if(C>=32&&C!=127&&!(C>=0x202A&&C<=0x202E)&&!(C>=0x2066&&C<=0x2069))Out.AppendChar(C);}
    Out.TrimStartAndEndInline();return Out;
}
}
bool AHQSeatedPreview::ShouldType(const FString& Phase,bool bLive,FDateTime ObservedUtc,FDateTime NowUtc)
{
    return Phase==TEXT("working")&&FreshObservation(bLive,ObservedUtc,NowUtc);
}
void AHQSeatedPreview::SetObservedPhase(const FString& Phase,bool bLive,FDateTime ObservedUtc,const FString& DisplayName)
{
    if(bForcedDemo)return;
    LastPhase=(Phase==TEXT("working")||Phase==TEXT("waiting")||Phase==TEXT("idle"))?Phase:TEXT("unknown");
    LastName=SafeName(DisplayName);LastObserved=ObservedUtc;bLastLive=bLive&&!LastName.IsEmpty();
    ApplyObservation(FDateTime::UtcNow());
}
void AHQSeatedPreview::ApplyObservation(FDateTime NowUtc)
{
    if(bForcedDemo||!Diagnostics.bReady)return;
    const bool Live=FreshObservation(bLastLive,LastObserved,NowUtc);
    const bool Type=ShouldType(LastPhase,Live,LastObserved,NowUtc);
    Diagnostics.bLiveProfile=Live;Diagnostics.ObservedPhase=Live?LastPhase:TEXT("unknown");
    UAnimSequence* Desired=Type?TypingClip.Get():IdleClip.Get();
    if(Desired&&Clip!=Desired)
    {
        const UAnimSingleNodeInstance* Node=Mesh->GetSingleNodeInstance();
        const float Phase=Node&&Clip&&Clip->GetPlayLength()>0.f?FMath::Clamp(Node->GetCurrentTime()/Clip->GetPlayLength(),0.f,.99999f):0.f;
        Clip=Desired;Mesh->PlayAnimation(Clip,true);Mesh->SetPosition(Phase*Clip->GetPlayLength(),false);
        Diagnostics.ClipLengthSeconds=Clip->GetPlayLength();
        Diagnostics.ClipTimeSeconds=Phase*Diagnostics.ClipLengthSeconds;++Diagnostics.ClipSwitches;
    }
    Diagnostics.bTypingVisual=Type;
    const TCHAR* Status=LastPhase==TEXT("working")?TEXT("calisiyor"):LastPhase==TEXT("waiting")?TEXT("bekliyor"):LastPhase==TEXT("idle")?TEXT("bosta"):TEXT("bilinmiyor");
    const FString Caption=Live?LastName+TEXT(" | ")+Status+TEXT(" / sim."):TEXT("Gorsel oturma pilotu / sim.");
    if(LastCaption!=Caption){LastCaption=Caption;Label->SetText(FText::FromString(Caption));}
}
void AHQSeatedPreview::FaceLabelToCamera()
{
    const APlayerController* PC=GetWorld()?GetWorld()->GetFirstPlayerController():nullptr;
    if(!PC)return;
    FVector Eye;FRotator Angle;PC->GetPlayerViewPoint(Eye,Angle);
    const FVector ToEye=Eye-Label->GetComponentLocation();
    const float Dist=ToEye.Size();const bool Visible=Dist>=200.f&&Dist<=1400.f;
    Label->SetVisibility(Visible);
    if(Visible)Label->SetWorldRotation(FRotator(0,ToEye.Rotation().Yaw,0));
}
void AHQSeatedPreview::FailClosed()
{
    Diagnostics.bReady=false;Diagnostics.bPoseSampled=false;Diagnostics.bLooping=false;Diagnostics.bTorsoCollision=false;
    Mesh->Stop();TorsoBox->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    SetActorEnableCollision(false);SetActorHiddenInGame(true);SetActorTickEnabled(false);
    UE_LOG(LogTemp,Warning,TEXT("HQ_SEATED_PREVIEW asset or rig validation failed"));
}
void AHQSeatedPreview::BeginPlay()
{
    Super::BeginPlay();
    Diagnostics.SeatIndex=SeatIndex;Diagnostics.FloorOrigin=SeatFloorOrigin(SeatIndex);
    SetActorLocationAndRotation(Diagnostics.FloorOrigin,FRotator::ZeroRotator,false,nullptr,ETeleportType::TeleportPhysics);
    FString Id,MeshPath,WalkPath;
    if(!AHQCharacterPilot::ResolvePilotAssets(Model,Id,MeshPath,WalkPath)||!WalkPath.Contains(TEXT("_OriginalWalk_InPlace"))){FailClosed();return;}
    const FString TypingPath=WalkPath.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalSeatedTyping"),ESearchCase::CaseSensitive);
    const FString IdlePath=WalkPath.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalSeatedIdle"),ESearchCase::CaseSensitive);
    USkeletalMesh* Asset=LoadObject<USkeletalMesh>(nullptr,*MeshPath);
    TypingClip=LoadObject<UAnimSequence>(nullptr,*TypingPath);
    if(!bForcedDemo)IdleClip=LoadObject<UAnimSequence>(nullptr,*IdlePath);
    const auto Valid=[Asset](const UAnimSequence* Anim){return Asset&&Anim&&Asset->GetSkeleton()&&Asset->GetSkeleton()==Anim->GetSkeleton()&&
        FMath::IsFinite(Anim->GetPlayLength())&&FMath::IsNearlyEqual(Anim->GetPlayLength(),ClipSeconds,ClipTolerance);};
    if(!Valid(TypingClip.Get())||(!bForcedDemo&&!Valid(IdleClip.Get()))){FailClosed();return;}
    Diagnostics.bPairValidated=!bForcedDemo&&IdleClip!=nullptr;
    Clip=bForcedDemo?TypingClip.Get():IdleClip.Get();
    Diagnostics.BoneCount=Asset->GetRefSkeleton().GetNum();
    Diagnostics.ClipLengthSeconds=Clip->GetPlayLength();
    if(Diagnostics.BoneCount!=ExpectedBones||!FMath::IsFinite(Diagnostics.ClipLengthSeconds)||
        !FMath::IsNearlyEqual(Diagnostics.ClipLengthSeconds,ClipSeconds,ClipTolerance))
    {FailClosed();return;}
    Mesh->SetSkeletalMesh(Asset);
    for(int32 I=0;I<UE_ARRAY_COUNT(BoneSuffixes);++I)
    {
        int32 Matches=0;
        for(int32 BoneIndex=0;BoneIndex<Mesh->GetNumBones();++BoneIndex)
        {
            const FName Bone=Mesh->GetBoneName(BoneIndex);
            if(Bone.ToString().EndsWith(BoneSuffixes[I],ESearchCase::IgnoreCase)) {ContactBones[I]=Bone;++Matches;}
        }
        if(Matches!=1){FailClosed();return;}
    }
    Mesh->SetAnimationMode(EAnimationMode::AnimationSingleNode);
    Mesh->PlayAnimation(Clip,true);
    if(!Mesh->GetSingleNodeInstance()){FailClosed();return;}
    TorsoBox->SetCollisionEnabled(bEnableTorsoCollision?ECollisionEnabled::QueryOnly:ECollisionEnabled::NoCollision);
    Diagnostics.bTorsoCollision=bEnableTorsoCollision;
    Diagnostics.bReady=true;
    Diagnostics.bLooping=true;
    Diagnostics.bTypingVisual=bForcedDemo;
    ApplyObservation(FDateTime::UtcNow());
    UE_LOG(LogTemp,Display,TEXT("HQ_SEATED_PREVIEW ready seat=%d bones=%d length=%.3f visualOnly=1"),
        SeatIndex,Diagnostics.BoneCount,Diagnostics.ClipLengthSeconds);
}
void AHQSeatedPreview::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if(!Diagnostics.bReady)return;
    ApplyObservation(FDateTime::UtcNow());FaceLabelToCamera();
    const UAnimSingleNodeInstance* Node=Mesh->GetSingleNodeInstance();
    if(!Node){FailClosed();return;}
    const float Time=Node->GetCurrentTime();
    if(!FMath::IsFinite(Time)){FailClosed();return;}
    if(Diagnostics.bPoseSampled&&Time+.1f<Diagnostics.ClipTimeSeconds)++Diagnostics.LoopsObserved;
    Diagnostics.ClipTimeSeconds=Time;
    Diagnostics.bLooping=Node->IsLooping()&&Node->IsPlaying();
    Diagnostics.MaxActorDriftCm=FMath::Max(Diagnostics.MaxActorDriftCm,
        static_cast<float>(FVector::Distance(Diagnostics.FloorOrigin,GetActorLocation())));
    FVector Positions[UE_ARRAY_COUNT(BoneSuffixes)];
    for(int32 I=0;I<UE_ARRAY_COUNT(BoneSuffixes);++I)
    {
        Positions[I]=GetActorTransform().InverseTransformPosition(Mesh->GetBoneLocation(ContactBones[I]));
        if(Positions[I].ContainsNaN()){FailClosed();return;}
    }
    Diagnostics.Hips=Positions[0];Diagnostics.LeftAnkle=Positions[1];Diagnostics.RightAnkle=Positions[2];
    Diagnostics.LeftToe=Positions[3];Diagnostics.RightToe=Positions[4];Diagnostics.LeftHand=Positions[5];
    Diagnostics.RightHand=Positions[6];Diagnostics.LeftForearm=Positions[7];Diagnostics.RightForearm=Positions[8];
    Diagnostics.bPoseSampled=true;
}
bool AHQSeatedPreview::ApplyWardrobeVariant(int32 Ordinal){
 if(!Diagnostics.bReady||bForcedDemo||Ordinal<0)return false;
 if(Ordinal==LastWardrobeOrdinal)return Diagnostics.bWardrobeApplied;
 LastWardrobeOrdinal=Ordinal;
 Diagnostics.bWardrobeApplied=FHQWardrobeBindings::Apply(Mesh,Model,Ordinal,Diagnostics.WardrobeVariant);
 return Diagnostics.bWardrobeApplied;
}
