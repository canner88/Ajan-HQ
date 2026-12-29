#include "HQCharacterPilot.h"
#include "HQPilotAnimInstance.h"
#include "GameFramework/PlayerController.h"
#include "Animation/AnimSequence.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "CollisionQueryParams.h"
#include "Engine/OverlapResult.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

AHQCharacterPilot::AHQCharacterPilot()
{
 PrimaryActorTick.bCanEverTick=true;
 Capsule=CreateDefaultSubobject<UCapsuleComponent>(TEXT("PilotCollision"));
 Capsule->InitCapsuleSize(CapsuleRadiusCm,CapsuleHalfHeightCm);
 Capsule->SetCollisionProfileName(TEXT("Pawn"));
 Capsule->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
 Capsule->SetGenerateOverlapEvents(false);
 SetRootComponent(Capsule);
 Mesh=CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("PilotMesh"));
 Mesh->SetupAttachment(Capsule);
 Mesh->SetRelativeLocation(FVector(0,0,-CapsuleHalfHeightCm-VisualSoleCompensationCm));
 Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
 Mesh->SetGenerateOverlapEvents(false);
 Mesh->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
 PilotLabel=CreateDefaultSubobject<UTextRenderComponent>(TEXT("VisualPilotLabel"));
 PilotLabel->SetupAttachment(Capsule);
 PilotLabel->SetRelativeLocation(FVector(0,0,CapsuleHalfHeightCm+9.f));
 PilotLabel->SetRelativeRotation(FRotator(0,180,0));
 PilotLabel->SetHorizontalAlignment(EHTA_Center);
 PilotLabel->SetWorldSize(6.f);
 PilotLabel->SetTextRenderColor(FColor(185,215,225));
 PilotLabel->SetVisibility(false);
 PilotLabel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}
namespace
{
 struct FHQPilotAssetSpec
 {
  EHQCharacterPilotModel Model;
  const TCHAR* Id;
  const TCHAR* Folder;
  const TCHAR* Stem;
  const TCHAR* FallbackLabel;
  float HeightCm;
 };
 // Exact clean FBX / original walk+idle inventory destinations. Existing model
 // ordinals remain stable; all ten entries have independent skeleton bindings.
 constexpr FHQPilotAssetSpec KnownPilotAssets[]={
  {EHQCharacterPilotModel::Elif,TEXT("elif"),TEXT("/Game/Characters/ElifPilot"),TEXT("ElifPilot"),TEXT("Elif"),173.439f},
  {EHQCharacterPilotModel::Aisha,TEXT("aisha_formal"),TEXT("/Game/Characters/Diversity/AishaFormal"),TEXT("AishaFormal"),TEXT("Aisha"),174.443f},
  {EHQCharacterPilotModel::Daniel,TEXT("daniel_formal"),TEXT("/Game/Characters/Diversity/DanielFormal"),TEXT("DanielFormal"),TEXT("Daniel"),181.916f},
  {EHQCharacterPilotModel::Kenji,TEXT("kenji_formal"),TEXT("/Game/Characters/Diversity/KenjiFormal"),TEXT("KenjiFormal"),TEXT("Kenji"),182.328f},
  {EHQCharacterPilotModel::Andre,TEXT("andre_casual"),TEXT("/Game/Characters/DiversityWave2/AndreCasual"),TEXT("AndreCasual"),TEXT("Andre"),180.685f},
  {EHQCharacterPilotModel::Arjun,TEXT("arjun_smart"),TEXT("/Game/Characters/DiversityWave2/ArjunSmart"),TEXT("ArjunSmart"),TEXT("Arjun"),181.022f},
  {EHQCharacterPilotModel::Emma,TEXT("emma_casual"),TEXT("/Game/Characters/DiversityWave2/EmmaCasual"),TEXT("EmmaCasual"),TEXT("Emma"),174.335f},
  {EHQCharacterPilotModel::Leo,TEXT("leo_smart"),TEXT("/Game/Characters/DiversityWave2/LeoSmart"),TEXT("LeoSmart"),TEXT("Leo"),182.086f},
  {EHQCharacterPilotModel::Mei,TEXT("mei_casual"),TEXT("/Game/Characters/DiversityWave2/MeiCasual"),TEXT("MeiCasual"),TEXT("Mei"),174.339f},
  {EHQCharacterPilotModel::Olivia,TEXT("olivia_smart"),TEXT("/Game/Characters/DiversityWave2/OliviaSmart"),TEXT("OliviaSmart"),TEXT("Olivia"),174.319f}
 };
 const FHQPilotAssetSpec* FindPilot(EHQCharacterPilotModel Model)
 {
  for(const auto& Spec:KnownPilotAssets)if(Spec.Model==Model)return &Spec;
  return nullptr;
 }
}
bool AHQCharacterPilot::ResolvePilotAssets(EHQCharacterPilotModel Model,FString& OutId,FString& OutMesh,FString& OutWalk)
{
 OutId.Reset();OutMesh.Reset();OutWalk.Reset();
 const FHQPilotAssetSpec* Spec=FindPilot(Model);if(!Spec)return false;
 OutId=Spec->Id;
 const FString MeshName=FString(TEXT("SK_"))+Spec->Stem;
 const FString WalkName=Model==EHQCharacterPilotModel::Elif?FString(TEXT("A_Elif_OriginalWalk_InPlace")):FString(TEXT("A_"))+Spec->Stem+TEXT("_OriginalWalk_InPlace");
 OutMesh=FString(Spec->Folder)+TEXT("/")+MeshName+TEXT(".")+MeshName;
 OutWalk=FString(Spec->Folder)+TEXT("/Motions/")+WalkName+TEXT(".")+WalkName;
 return true;
}
FString AHQCharacterPilot::PilotFallbackName(EHQCharacterPilotModel Model)
{
 const FHQPilotAssetSpec* Spec=FindPilot(Model);
 return Spec?FString(Spec->FallbackLabel):FString();
}
float AHQCharacterPilot::PilotExpectedHeightCm(EHQCharacterPilotModel Model)
{
 const FHQPilotAssetSpec* Spec=FindPilot(Model);return Spec?Spec->HeightCm:0.f;
}
bool AHQCharacterPilot::ConfigurePilot(EHQCharacterPilotModel InModel,bool bShowPilotLabel)
{
 if(HasActorBegunPlay()||Diagnostics.bReady)return false;
 FString Id,MeshPath,WalkPath;if(!ResolvePilotAssets(InModel,Id,MeshPath,WalkPath))return false;
 PilotModel=InModel;bShowLabel=bShowPilotLabel;return true;
}
float AHQCharacterPilot::PhaseForDistance(float DistanceCm)
{
 return FMath::Fmod(FMath::Max(0.f,DistanceCm),WalkCycleCm)/WalkCycleCm;
}
bool AHQCharacterPilot::IsStance(float Phase,int32 FootIndex)
{
 return FMath::Fmod(FMath::Max(0.f,Phase)+(FootIndex==1?.5f:0.f),1.f)<.6f;
}
void AHQCharacterPilot::BeginPlay()
{
 Super::BeginPlay();
 FString Id,MeshPath,WalkPath;
 if(!ResolvePilotAssets(PilotModel,Id,MeshPath,WalkPath)){
  UE_LOG(LogTemp,Error,TEXT("HQ_PILOT invalid model enum"));SetActorHiddenInGame(true);SetActorEnableCollision(false);SetActorTickEnabled(false);return;
 }
 Diagnostics.ModelId=Id;
 USkeletalMesh* Asset=LoadObject<USkeletalMesh>(nullptr,*MeshPath);
 WalkClip=LoadObject<UAnimSequence>(nullptr,*WalkPath);
 Diagnostics.bOriginalMotion=WalkClip!=nullptr;
 if(PilotModel==EHQCharacterPilotModel::Elif&&!WalkClip&&FParse::Param(FCommandLine::Get(),TEXT("HQLocalOpenGameWalk"))){
  WalkClip=LoadObject<UAnimSequence>(nullptr,TEXT("/Game/Characters/ElifPilot/Motions/A_Elif_StandardWalk_InPlace.A_Elif_StandardWalk_InPlace"));
  if(WalkClip)UE_LOG(LogTemp,Warning,TEXT("HQ_PILOT private licensed motion explicitly selected; not redistributable"));
 }
 if(!Asset||!WalkClip||Asset->GetSkeleton()!=WalkClip->GetSkeleton()){
  UE_LOG(LogTemp,Error,TEXT("HQ_PILOT assets unavailable or skeleton mismatch model=%s"),*Id);SetActorHiddenInGame(true);SetActorEnableCollision(false);SetActorTickEnabled(false);return;
 }
 const float HeightCm=static_cast<float>(Asset->GetImportedBounds().BoxExtent.Z*2.0);
 const float ExpectedHeightCm=PilotExpectedHeightCm(PilotModel);
 if(!FMath::IsFinite(HeightCm)||!FMath::IsNearlyEqual(HeightCm,ExpectedHeightCm,2.f)||HeightCm>2.f*CapsuleHalfHeightCm-2.f){
  UE_LOG(LogTemp,Error,TEXT("HQ_PILOT height mismatch model=%s actual=%.3f expected=%.3f"),*Id,HeightCm,ExpectedHeightCm);
  SetActorHiddenInGame(true);SetActorEnableCollision(false);SetActorTickEnabled(false);return;
 }
 Mesh->SetSkeletalMesh(Asset);
 LengthSeconds=WalkClip->GetPlayLength();
 if(!FMath::IsNearlyEqual(LengthSeconds,1.f,.025f)||Mesh->GetNumBones()!=81||Mesh->GetBoneName(0)!=FName(TEXT("Rig"))){
  UE_LOG(LogTemp,Error,TEXT("HQ_PILOT unexpected animation length/bone count %f %d"),LengthSeconds,Mesh->GetNumBones());SetActorHiddenInGame(true);SetActorEnableCollision(false);SetActorTickEnabled(false);return;
 }
 for(int32 Index=0;Index<Mesh->GetNumBones();++Index){
  const FName Bone=Mesh->GetBoneName(Index);const FString Name=Bone.ToString();
  if(Name.EndsWith(TEXT("LeftFoot")))FootBoneNames[0]=Bone;
  if(Name.EndsWith(TEXT("RightFoot")))FootBoneNames[1]=Bone;
  if(Name.EndsWith(TEXT("LeftToeBase")))ToeBoneNames[0]=Bone;
  if(Name.EndsWith(TEXT("RightToeBase")))ToeBoneNames[1]=Bone;
 }
 if(FootBoneNames[0].IsNone()||FootBoneNames[1].IsNone()||ToeBoneNames[0].IsNone()||ToeBoneNames[1].IsNone()){UE_LOG(LogTemp,Error,TEXT("HQ_PILOT foot bones unavailable"));SetActorHiddenInGame(true);SetActorEnableCollision(false);SetActorTickEnabled(false);return;}
 Mesh->SetAnimationMode(EAnimationMode::AnimationSingleNode);
 Mesh->SetAnimation(WalkClip);
 Mesh->Stop();
 // No animation-component clock: manually seek and evaluate from swept travel.
 if(Diagnostics.bOriginalMotion&&!FParse::Param(FCommandLine::Get(),TEXT("HQSingleNodeWalk"))){
  const FString IdlePath=WalkPath.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalStandingIdle"));
  IdleClip=LoadObject<UAnimSequence>(nullptr,*IdlePath);
  if(IdleClip&&IdleClip->GetSkeleton()==Asset->GetSkeleton()){
   Mesh->SetAnimInstanceClass(UHQPilotAnimInstance::StaticClass());
   BlendAnim=Cast<UHQPilotAnimInstance>(Mesh->GetAnimInstance());
   if(BlendAnim&&BlendAnim->Configure(WalkClip,IdleClip,static_cast<float>(PilotModel)*.61f))Diagnostics.bBlendedMotion=true;
   else{
    BlendAnim=nullptr;
    Mesh->SetAnimationMode(EAnimationMode::AnimationSingleNode);Mesh->SetAnimation(WalkClip);Mesh->Stop();
   }
  }
 }
 Mesh->SetComponentTickEnabled(false);
 FloorZ=GetActorLocation().Z-CapsuleHalfHeightCm;
 Diagnostics.bReady=true;
 if(bShowLabel){
  const FString Label=PilotFallbackName(PilotModel);
  PilotLabel->SetText(FText::FromString(FString(Label)+TEXT("\nGorsel pilot")));PilotLabel->SetVisibility(true);
 }
 Diagnostics.bGroundSupported=HasFloorSupport(GetActorLocation()-FVector(0,0,CapsuleHalfHeightCm));
 EvaluatePose(false);
 UE_LOG(LogTemp,Display,TEXT("HQ_PILOT ready=1 boneCount=%d duration=%.3f cycleCm=%.1f model=%s original=%d"),Mesh->GetNumBones(),LengthSeconds,WalkCycleCm,*Id,Diagnostics.bOriginalMotion);
}
bool AHQCharacterPilot::HasFloorSupport(const FVector& Point,float* OutFloorZ,bool bLog) const
{
 if(!GetWorld())return false;
 FCollisionQueryParams Query(SCENE_QUERY_STAT(HQPilotFloor),false,this);
 FHitResult Hit;
 const bool bHit=GetWorld()->LineTraceSingleByChannel(Hit,Point+FVector(0,0,20),Point-FVector(0,0,20),ECC_Visibility,Query);
 const bool bValid=bHit&&!Hit.bStartPenetrating&&Hit.ImpactNormal.Z>.9f&&FMath::Abs(Hit.ImpactPoint.Z-Point.Z)<3.f;
 if(bLog||!bValid)UE_LOG(LogTemp,Display,TEXT("HQ_PILOT_FLOOR accepted=%d hit=%d startPenetrating=%d point=%s hitZ=%.3f normalZ=%.3f actor=%s component=%s item=%d"),bValid,bHit,Hit.bStartPenetrating,*Point.ToCompactString(),Hit.ImpactPoint.Z,Hit.ImpactNormal.Z,*GetNameSafe(Hit.GetActor()),*GetNameSafe(Hit.GetComponent()),Hit.Item);
 if(bValid&&OutFloorZ)*OutFloorZ=Hit.ImpactPoint.Z;
 return bValid;
}
bool AHQCharacterPilot::PlaceAtFloor(FVector FloorPoint,FRotator Yaw)
{
 if(!Diagnostics.bReady||!GetWorld()||FloorPoint.ContainsNaN()||Yaw.ContainsNaN())return false;
 float Ground=FloorPoint.Z;if(!HasFloorSupport(FloorPoint,&Ground,true))return false;
 FCollisionQueryParams Query(SCENE_QUERY_STAT(HQPilotPlacement),false,this);
 const FCollisionShape Shape=FCollisionShape::MakeCapsule(CapsuleRadiusCm,CapsuleHalfHeightCm);
 // A small vertical separation prevents scaled floor-contact margins from
 // rejecting a horizontal capsule sweep. The mesh is offset by exactly the same
 // amount; the visual sole separately subtracts 1.6cm to match 0.2cm tiles.
 for(const float Clearance:{2.f,3.5f,5.f}){
  const FVector Center(FloorPoint.X,FloorPoint.Y,Ground+CapsuleHalfHeightCm+Clearance);
  TArray<FOverlapResult> Hits;
  const bool bBlocked=GetWorld()->OverlapMultiByProfile(Hits,Center,FQuat::Identity,FName(TEXT("Pawn")),Shape,Query);
  UE_LOG(LogTemp,Display,TEXT("HQ_PILOT_PLACE_TEST center=%s clearance=%.2f blocked=%d overlaps=%d"),*Center.ToCompactString(),Clearance,bBlocked,Hits.Num());
  if(bBlocked){
   int32 Logged=0;for(const FOverlapResult& Hit:Hits){if(Hit.bBlockingHit&&Logged++<8)UE_LOG(LogTemp,Display,TEXT("HQ_PILOT_PLACE_BLOCK actor=%s component=%s item=%d"),*GetNameSafe(Hit.GetActor()),*GetNameSafe(Hit.GetComponent()),Hit.ItemIndex);}
   continue;
  }
  ClearRoute();SetActorLocationAndRotation(Center,FRotator(0,Yaw.Yaw,0),false,nullptr,ETeleportType::TeleportPhysics);
  FloorZ=Ground;for(bool& V:bIdleAnchorValid)V=false;Diagnostics.MaxIdleAnkleDriftCm=0.f;Diagnostics.IdleSamples=0;Mesh->SetRelativeLocation(FVector(0,0,-CapsuleHalfHeightCm-Clearance-VisualSoleCompensationCm));Diagnostics.bGroundSupported=true;EvaluatePose(false);
  UE_LOG(LogTemp,Display,TEXT("HQ_PILOT_PLACE accepted=1 floorZ=%.3f capsuleClearance=%.2f meshZ=%.2f"),FloorZ,Clearance,Mesh->GetRelativeLocation().Z);
  return true;
 }
 UE_LOG(LogTemp,Warning,TEXT("HQ_PILOT_PLACE accepted=0 collision rejected all safe heights"));
 return false;
}
bool AHQCharacterPilot::SetRoute(const TArray<FVector>& FloorWaypoints,bool bLoop)
{
 if(!Diagnostics.bReady||FloorWaypoints.Num()<1||FloorWaypoints.Num()>32)return false;
 for(const FVector& P:FloorWaypoints){float Ground=0; if(P.ContainsNaN()||FMath::Abs(P.Z-FloorZ)>3.f||!HasFloorSupport(P,&Ground,true)||FMath::Abs(Ground-FloorZ)>.5f)return false;}
 Route=FloorWaypoints;Waypoint=0;bLoopRoute=bLoop;VelocityCm=0;PauseRemaining=0.f;Diagnostics.bRouteActive=true;return true;
}
void AHQCharacterPilot::ClearRoute()
{
 Route.Reset();Waypoint=0;bLoopRoute=false;VelocityCm=0;PauseRemaining=0.f;Diagnostics.bRouteActive=false;Diagnostics.SpeedCmPerSecond=0;for(bool& V:bPlantValid)V=false;
}
void AHQCharacterPilot::EvaluatePose(bool bStraightMoving,float Elapsed,bool bTurning)
{
 if(!Diagnostics.bReady)return;
 bool bPureWalk=bStraightMoving,bPureIdle=false;
 if(BlendAnim&&BlendAnim->IsConfigured()){
  BlendAnim->SetPilotFrame(Diagnostics.DistanceCm,Elapsed,bStraightMoving);
  const FHQPilotAnimClock& Clock=BlendAnim->GetClock();
  bPureWalk=bStraightMoving&&Clock.IsPureWalk();bPureIdle=!bStraightMoving&&!bTurning&&Clock.IsPureIdle();
  if(Clock.IsTransition())++Diagnostics.TransitionSamples;
 }else Mesh->SetPosition(Diagnostics.Phase*LengthSeconds,false);
 Mesh->TickAnimation(0.f,false);
 Mesh->RefreshBoneTransforms();
 for(int32 Foot=0;Foot<2;++Foot){
  const FVector Here=Mesh->GetBoneLocation(FootBoneNames[Foot]);
    FVector Toes=Mesh->GetBoneLocation(ToeBoneNames[Foot])-Here;Toes.Z=0;
  if(Toes.SizeSquared()>1.f){
   const float SignedDot=FVector::DotProduct(Toes.GetSafeNormal(),GetActorForwardVector());
   Diagnostics.MinToeForwardDot=FMath::Min(Diagnostics.MinToeForwardDot,SignedDot);
   ++Diagnostics.ToeDirectionSamples;
  }
  const float Height=Here.Z-FloorZ;
  if(Diagnostics.MinAnkleHeightCm==0.f||Height<Diagnostics.MinAnkleHeightCm)Diagnostics.MinAnkleHeightCm=Height;
  const bool bPlant=bPureWalk&&IsStance(Diagnostics.Phase,Foot);
  if(bPlant&&bPlantValid[Foot]){
   Diagnostics.MaxStraightPlantedDriftCm=FMath::Max(Diagnostics.MaxStraightPlantedDriftCm,static_cast<float>(FVector::Dist2D(Here,PlantAnchor[Foot])));
   ++Diagnostics.PlantedSamples;
  }else if(bPlant)PlantAnchor[Foot]=Here;
  bPlantValid[Foot]=bPlant;
  if(bPureIdle&&bIdleAnchorValid[Foot]){
   Diagnostics.MaxIdleAnkleDriftCm=FMath::Max(Diagnostics.MaxIdleAnkleDriftCm,static_cast<float>(FVector::Dist(Here,IdleAnchor[Foot])));++Diagnostics.IdleSamples;
  }else if(bPureIdle)IdleAnchor[Foot]=Here;
  bIdleAnchorValid[Foot]=bPureIdle;
 }
}
void AHQCharacterPilot::Tick(float DeltaSeconds)
{
 Super::Tick(DeltaSeconds);
 if(!Diagnostics.bReady||!FMath::IsFinite(DeltaSeconds)||DeltaSeconds<=0.f)return;
 FaceLabelToCamera();
 if(!Route.IsValidIndex(Waypoint)){if(BlendAnim)EvaluatePose(false,FMath::Min(DeltaSeconds,.055f));return;}
 const float Dt=FMath::Min(DeltaSeconds,.055f),Arrival=1.f;
 if(PauseRemaining>0.f){PauseRemaining=FMath::Max(0.f,PauseRemaining-Dt);Diagnostics.SpeedCmPerSecond=0.f;EvaluatePose(false,Dt);return;}
 FVector To=Route[Waypoint]-GetActorLocation();To.Z=0;
 const float Remaining=To.Size();
 if(Remaining<=Arrival){
  ++Diagnostics.ReachedWaypoints;
  if(++Waypoint>=Route.Num()){
   if(bLoopRoute)Waypoint=0;else{ClearRoute();EvaluatePose(false,Dt);return;}
  }
  VelocityCm=0;Diagnostics.SpeedCmPerSecond=0;PauseRemaining=.65f+.20f*static_cast<float>((static_cast<int32>(PilotModel)+Waypoint)%4);for(bool& V:bPlantValid)V=false;EvaluatePose(false,Dt);return;
 }
 const FVector Dir=To.GetSafeNormal();
 const float Current=GetActorRotation().Yaw,Desired=Dir.Rotation().Yaw,Error=FMath::FindDeltaAngleDegrees(Current,Desired);
 if(FMath::Abs(Error)>1.f){
  // A capsule is rotationally symmetric. Stop before changing heading to avoid
  // sideways translation and never claim planted-foot IK during this pilot turn.
  const float NewYaw=Current+FMath::Clamp(Error,-150.f*Dt,150.f*Dt);
  SetActorRotation(FRotator(0,NewYaw,0));VelocityCm=0;Diagnostics.SpeedCmPerSecond=0;for(bool& V:bPlantValid)V=false;
  ++Diagnostics.TurningFrames;EvaluatePose(false,Dt,true);return;
 }
 const float TargetSpeed=FMath::Min(MaxWalkSpeed,FMath::Sqrt(2.f*160.f*Remaining));
 VelocityCm=FMath::FInterpConstantTo(VelocityCm,TargetSpeed,Dt,160.f);
 const FVector Delta=Dir*FMath::Min(VelocityCm*Dt,Remaining);
 const FVector Start=GetActorLocation(),Support=Start+Delta-FVector(0,0,Start.Z-FloorZ);
 float SupportZ=FloorZ;Diagnostics.bGroundSupported=HasFloorSupport(Support,&SupportZ)&&FMath::Abs(SupportZ-FloorZ)<=.5f;
 if(!Diagnostics.bGroundSupported){++Diagnostics.GroundRejects;ClearRoute();return;}
 FHitResult Hit;
 AddActorWorldOffset(Delta,true,&Hit);
 const float Moved=FVector::Dist2D(Start,GetActorLocation());
 Diagnostics.DistanceCm+=Moved;
 Diagnostics.Phase=PhaseForDistance(Diagnostics.DistanceCm);
 Diagnostics.SpeedCmPerSecond=Moved/Dt;
 if(Moved>.001f||BlendAnim)EvaluatePose(Moved>.001f&&!Hit.bBlockingHit,Dt);
 if(Hit.bBlockingHit){
  ++Diagnostics.BlockingHits;ClearRoute();
  UE_LOG(LogTemp,Display,TEXT("HQ_PILOT blocked safely distance=%.2f"),Diagnostics.DistanceCm);
 }
}

void AHQCharacterPilot::FaceLabelToCamera(){
 if(!bShowLabel||!PilotLabel||!GetWorld())return;
 const APlayerController* PC=GetWorld()->GetFirstPlayerController();if(!PC)return;
 FVector Eye;FRotator Ang;PC->GetPlayerViewPoint(Eye,Ang);
 const FVector ToEye=Eye-PilotLabel->GetComponentLocation();
 const float Dist=ToEye.Size();const bool Visible=Dist>=230.f&&Dist<=1400.f;
 PilotLabel->SetVisibility(Visible);
 if(Visible)PilotLabel->SetWorldRotation(FRotator(0,ToEye.Rotation().Yaw,0));
}

void AHQCharacterPilot::SetPresentedIdentity(const FString& Name,const FString& Phase,bool bLive){
 if(!PilotLabel||!bShowLabel)return;
 if(PilotModel==EHQCharacterPilotModel::Elif||!bLive){
  const FString Label=PilotFallbackName(PilotModel);
  PilotLabel->SetText(FText::FromString(FString(Label)+TEXT("\nGorsel pilot")));
  return;
 }
 const TCHAR* Status=Phase==TEXT("working")?TEXT("Calisiyor"):Phase==TEXT("waiting")?TEXT("Bekliyor"):Phase==TEXT("idle")?TEXT("Bosta"):TEXT("Bilinmiyor");
 PilotLabel->SetText(FText::FromString(Name.Left(32)+TEXT("\n")+Status+TEXT(" / sim.")));
}

