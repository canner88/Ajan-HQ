#include "HQGameMode.h"
#include "HQExplorer.h"
#include "HQOfficeController.h"
#include "HQStatusHUD.h"
#include "HQOfficeScene.h"
#include "HQSnapshotBridge.h"
#include "HQAgentMarkers.h"
#include "HQCharacterPilot.h"
#include "HQPilotIdentityPresenter.h"
#include "Camera/CameraActor.h"
#include "UnrealClient.h"
#include "Misc/Paths.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerStart.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "HAL/PlatformMisc.h"
#include "TimerManager.h"
#include "GameFramework/PlayerController.h"
#include "Components/InstancedStaticMeshComponent.h"
AHQGameMode::AHQGameMode(){PrimaryActorTick.bCanEverTick=true;PrimaryActorTick.bStartWithTickEnabled=false;DefaultPawnClass=AHQExplorer::StaticClass();PlayerControllerClass=AHQOfficeController::StaticClass();HUDClass=AHQStatusHUD::StaticClass();}
AActor* AHQGameMode::ChoosePlayerStart_Implementation(AController* Player){
 if(!IsValid(OfficeStart)){FActorSpawnParameters Params;Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AlwaysSpawn;OfficeStart=GetWorld()->SpawnActor<APlayerStart>(AHQOfficeScene::EntryTransform().GetLocation()+FVector(0,0,8),AHQOfficeScene::EntryTransform().Rotator(),Params);}
 return OfficeStart?OfficeStart.Get():Super::ChoosePlayerStart_Implementation(Player);
}
void AHQGameMode::StartPlay(){
 FActorSpawnParameters Params;Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
 AHQOfficeScene* Office=GetWorld()->SpawnActor<AHQOfficeScene>(FVector::ZeroVector,FRotator::ZeroRotator,Params);
 AHQSnapshotBridge* Snapshot=GetWorld()->SpawnActor<AHQSnapshotBridge>(FVector::ZeroVector,FRotator::ZeroRotator,Params);
 AHQAgentMarkers* Markers=GetWorld()->SpawnActor<AHQAgentMarkers>(FVector::ZeroVector,FRotator::ZeroRotator,Params); if(Markers)Markers->Connect(Snapshot);
 Super::StartPlay();
 // A visual pilot, not a claim that Elif or an OpenBot agent is currently working.
 // Scene components register in StartPlay; wait for the physics scene to receive
 // their instance bodies before querying floor or capsule collision.
 const auto PilotRef=MakeShared<TWeakObjectPtr<AHQCharacterPilot>>();
 const auto Population=MakeShared<TArray<TWeakObjectPtr<AHQCharacterPilot>>>();
 const bool bObstacle=FParse::Param(FCommandLine::Get(),TEXT("HQObstacleTest"));
 const bool bFullPopulationTest=FParse::Param(FCommandLine::Get(),TEXT("HQFullPopulationTest"));
 const bool bPopulationTest=bFullPopulationTest||FParse::Param(FCommandLine::Get(),TEXT("HQPopulationTest"));
 const bool bIdleTest=FParse::Param(FCommandLine::Get(),TEXT("HQIdleTest"));
 const bool bAnnexTest=FParse::Param(FCommandLine::Get(),TEXT("HQAnnexTest"));
 const bool bOffline=FParse::Param(FCommandLine::Get(),TEXT("HQOffline"));
 const TWeakObjectPtr<AHQSnapshotBridge> IdentityBridge(Snapshot);
 FTimerHandle PilotStart;
 GetWorldTimerManager().SetTimer(PilotStart,FTimerDelegate::CreateWeakLambda(this,[this,Params,PilotRef,Population,bObstacle,IdentityBridge](){
  FHitResult FloorHit;
  const bool bProbe=GetWorld()->LineTraceSingleByChannel(FloorHit,FVector(-1100,0,100),FVector(-1100,0,-100),ECC_Visibility);
  UE_LOG(LogTemp,Display,TEXT("AHQ_PILOT_FLOOR_PROBE hit=%d z=%.3f normal=%.3f"),bProbe,FloorHit.ImpactPoint.Z,FloorHit.ImpactNormal.Z);
  auto SpawnPilot=[this](EHQCharacterPilotModel Model,const FVector& Floor,const TArray<FVector>& Route,bool Loop)->AHQCharacterPilot*{
   const FTransform Transform(FRotator::ZeroRotator,Floor+FVector(0,0,97.f));
   AHQCharacterPilot* Pilot=GetWorld()->SpawnActorDeferred<AHQCharacterPilot>(AHQCharacterPilot::StaticClass(),Transform,nullptr,nullptr,ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
   if(!Pilot)return nullptr;
   if(!Pilot->ConfigurePilot(Model,true)){Pilot->Destroy();return nullptr;}
   Pilot->FinishSpawning(Transform);
   const bool bPlaced=Pilot->IsPilotReady()&&Pilot->PlaceAtFloor(Floor,FRotator::ZeroRotator);
   const bool bRoute=bPlaced&&Pilot->SetRoute(Route,Loop);
   UE_LOG(LogTemp,Display,TEXT("AHQ_PILOT_ROUTE model=%d placed=%d route=%d"),static_cast<int32>(Model),bPlaced,bRoute);
   if(!bRoute){Pilot->Destroy();return nullptr;}
   return Pilot;
  };
  const TArray<FVector> MainRoute=bObstacle?TArray<FVector>{FVector(-1100,200,0)}:TArray<FVector>{FVector(-850,0,0),FVector(-600,0,0),FVector(-850,0,0)};
  *PilotRef=SpawnPilot(EHQCharacterPilotModel::Elif,FVector(-1100,0,0),MainRoute,!bObstacle);
  if(!bObstacle){
   // These are explicit, locally autonomous simulation pilots. Their lanes
   // are disjoint; real provider work/presence remains in the status layer.
   const struct { EHQCharacterPilotModel Model;float Start,End,Y; } Lanes[]={
    {EHQCharacterPilotModel::Aisha,-430.f,-180.f,0.f},
    {EHQCharacterPilotModel::Daniel,15.f,350.f,0.f},
    {EHQCharacterPilotModel::Kenji,550.f,1080.f,0.f},
    {EHQCharacterPilotModel::Andre,-490.f,-160.f,-295.f},
    {EHQCharacterPilotModel::Arjun,50.f,390.f,-295.f},
    {EHQCharacterPilotModel::Emma,610.f,1080.f,-295.f},
    {EHQCharacterPilotModel::Leo,-490.f,-160.f,295.f},
    {EHQCharacterPilotModel::Mei,50.f,390.f,295.f},
    {EHQCharacterPilotModel::Olivia,610.f,1080.f,295.f}
   };
   for(const auto& L: Lanes){
    if(AHQCharacterPilot* P=SpawnPilot(L.Model,FVector(L.Start,L.Y,0),{FVector(L.End,L.Y,0),FVector(L.Start,L.Y,0)},true))Population->Add(P);
   }
  }
  TArray<AHQCharacterPilot*> PilotActors;
  if(PilotRef->IsValid())PilotActors.Add(PilotRef->Get());
  for(const auto& Ref:*Population)if(Ref.IsValid())PilotActors.Add(Ref.Get());
  if(AHQPilotIdentityPresenter* Presenter=GetWorld()->SpawnActor<AHQPilotIdentityPresenter>(FVector::ZeroVector,FRotator::ZeroRotator,Params)){
   Presenter->Connect(IdentityBridge.Get(),PilotActors,false);
  }
 }),.75f,false);
 bVisualQA=FParse::Param(FCommandLine::Get(),TEXT("HQVisualQA"));
 if(bVisualQA){
  SetActorTickEnabled(true);
  if(APlayerController* PC=GetWorld()->GetFirstPlayerController()){
   ACameraActor* Camera=GetWorld()->SpawnActor<ACameraActor>(FVector(-730,-70,145),(FVector(-950,0,100)-FVector(-730,-70,145)).Rotation(),Params);
   if(Camera)PC->SetViewTarget(Camera);
  }
 }
  UE_LOG(LogTemp,Display,TEXT("AjanHQ: native office and local snapshot bridge started (no task dispatch)."));
 if(FParse::Param(FCommandLine::Get(),TEXT("HQSmokeTest"))){
  TWeakObjectPtr<AHQOfficeScene> SceneRef(Office);TWeakObjectPtr<AHQSnapshotBridge> BridgeRef(Snapshot);
  FTimerHandle Smoke;
  GetWorldTimerManager().SetTimer(Smoke,FTimerDelegate::CreateLambda([SceneRef,BridgeRef,PilotRef,Population,bObstacle,bPopulationTest,bFullPopulationTest,bIdleTest,bAnnexTest,bOffline](){
   const AHQSnapshotBridge* B=BridgeRef.Get();const bool bScene=SceneRef.IsValid();
      UWorld* W=bScene?SceneRef->GetWorld():nullptr;APlayerController* PC=W?W->GetFirstPlayerController():nullptr;
   APawn* Pawn=PC?PC->GetPawn():nullptr;
   TArray<UInstancedStaticMeshComponent*> Components; if(bScene)SceneRef->GetComponents(Components);
   int32 Instances=0;for(auto* C:Components)if(C)Instances+=C->GetInstanceCount();
   FHitResult Hit;FCollisionQueryParams Q; if(Pawn)Q.AddIgnoredActor(Pawn);
   const FVector Entry=AHQOfficeScene::EntryTransform().GetLocation();
   const bool bFloor=W&&W->LineTraceSingleByChannel(Hit,Entry+FVector(0,0,100),Entry-FVector(0,0,150),ECC_Visibility,Q);
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_GEOMETRY pawn=%d instances=%d entryFloor=%d"),Pawn!=nullptr,Instances,bFloor);
   const FHQPilotDiagnostics D=PilotRef->IsValid()?PilotRef->Get()->GetPilotDiagnostics():FHQPilotDiagnostics();
   const auto WalkPass=[](const FHQPilotDiagnostics& P){return P.bReady&&P.bOriginalMotion&&P.DistanceCm>=100.f&&P.PlantedSamples>=10&&P.GroundRejects==0&&P.BlockingHits==0&&P.MaxStraightPlantedDriftCm<=1.5f&&P.TurningFrames>0&&P.ToeDirectionSamples>=10&&P.MinToeForwardDot>.75f;};
   const bool bMotionPass=bObstacle?(D.bReady&&D.bOriginalMotion&&D.BlockingHits>0&&!D.bRouteActive&&D.GroundRejects==0&&D.DistanceCm>1.f&&D.DistanceCm<100.f):WalkPass(D);
   const bool bIdlePass=!bIdleTest||(D.bBlendedMotion&&D.TransitionSamples>10&&(!bObstacle||(D.IdleSamples>=30&&D.MaxIdleAnkleDriftCm<=.5f)));
   const bool bPilot=bMotionPass&&bIdlePass;
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_IDLE pass=%d blend=%d idleSamples=%d transitionSamples=%d idleDriftCm=%.3f"),bIdlePass,D.bBlendedMotion,D.IdleSamples,D.TransitionSamples,D.MaxIdleAnkleDriftCm);
   int32 Qualified=0;
   for(const auto& Ref:*Population){
    if(!Ref.IsValid())continue;
    const FHQPilotDiagnostics P=Ref->GetPilotDiagnostics();const bool Pass=WalkPass(P)&&(!bIdleTest||(P.bBlendedMotion&&P.TransitionSamples>10));
    Qualified+=Pass?1:0;
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_DIVERSITY model=%s pass=%d travel=%.2f drift=%.3f toe=%.3f blocked=%d groundRejects=%d"),*P.ModelId,Pass,P.DistanceCm,P.MaxStraightPlantedDriftCm,P.MinToeForwardDot,P.BlockingHits,P.GroundRejects);
   }
   int32 LiveIdentities=0,IdentitySlots=0;bool bElifVisualOnly=false;
   if(W)for(TActorIterator<AHQPilotIdentityPresenter> It(W);It;++It){
    for(const FHQPilotIdentity& Identity:It->Identities){
     ++IdentitySlots;if(Identity.bLiveProfile)++LiveIdentities;
     if(Identity.Model==EHQCharacterPilotModel::Elif&&!Identity.bLiveProfile)bElifVisualOnly=true;
    }break;
   }
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_IDENTITIES slots=%d live=%d elifVisualOnly=%d"),IdentitySlots,LiveIdentities,bElifVisualOnly);
   const int32 Expected=bFullPopulationTest?9:3;
   const bool bPopulationPass=!bPopulationTest||(Qualified>=Expected&&IdentitySlots>=Expected+1&&(bOffline?LiveIdentities==0:LiveIdentities>=Expected)&&bElifVisualOnly);
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_POPULATION count=%d qualified=%d required=%d pass=%d"),Population->Num(),Qualified,bPopulationTest,bPopulationPass);
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_PILOT %s ready=%d distance=%.2f samples=%d driftCm=%.3f turnFrames=%d blocked=%d groundRejects=%d ankleMinCm=%.3f toeForwardDot=%.3f toeSamples=%d"),bPilot?TEXT("PASS"):TEXT("FAIL"),D.bReady,D.DistanceCm,D.PlantedSamples,D.MaxStraightPlantedDriftCm,D.TurningFrames,D.BlockingHits,D.GroundRejects,D.MinAnkleHeightCm,D.MinToeForwardDot,D.ToeDirectionSamples);
   bool bAnnexPass=true;
   if(bAnnexTest){
    FHitResult R1,R2,AnnexFloor;
    FCollisionQueryParams Passage(SCENE_QUERY_STAT(HQAnnexDoor),false);if(Pawn)Passage.AddIgnoredActor(Pawn);
    const FCollisionShape PlayerShape=FCollisionShape::MakeCapsule(34.f,88.f);
    const bool Block1=W&&W->SweepSingleByProfile(R1,FVector(2150,-72,90),FVector(2270,-72,90),FQuat::Identity,TEXT("Pawn"),PlayerShape,Passage);
    const bool Block2=W&&W->SweepSingleByProfile(R2,FVector(2150,575,90),FVector(2270,575,90),FQuat::Identity,TEXT("Pawn"),PlayerShape,Passage);
    const bool Ground=W&&W->LineTraceSingleByChannel(AnnexFloor,FVector(2700,0,60),FVector(2700,0,-40),ECC_Visibility,Passage)&&AnnexFloor.ImpactNormal.Z>.9f;
    bAnnexPass=W&&!Block1&&!Block2&&Ground;
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_ANNEX pass=%d door1Blocked=%d door2Blocked=%d floor=%d"),bAnnexPass,Block1,Block2,Ground);
   }
   const bool bData=bOffline?(B&&!B->bPortfolioAvailable&&!B->bAgentsConnected&&B->Tasks.IsEmpty()&&B->Agents.IsEmpty()):(B&&B->bPortfolioAvailable&&B->bAgentsConnected&&B->Agents.Num()>0&&B->Tasks.Num()>0);
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_DATA offline=%d pass=%d"),bOffline,bData);
   const bool bPass=bScene&&Pawn&&Instances>100&&bFloor&&bAnnexPass&&bData&&bPilot&&bPopulationPass;
   UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_SMOKE %s scene=%d portfolio=%d agentsConnected=%d tasks=%d agents=%d"),bPass?TEXT("PASS"):TEXT("FAIL"),bScene,B?B->bPortfolioAvailable:false,B?B->bAgentsConnected:false,B?B->Tasks.Num():0,B?B->Agents.Num():0);
   FPlatformMisc::RequestExitWithStatus(false,bPass?0:1);
  }),12.f,false);
 }
}
void AHQGameMode::Tick(float DeltaSeconds){
 Super::Tick(DeltaSeconds);
 if(!bVisualQA||!FMath::IsFinite(DeltaSeconds)||DeltaSeconds<=0.f)return;
 const float Before=VisualElapsed;VisualElapsed+=DeltaSeconds;
 if(VisualElapsed>=2.f&&VisualElapsed<10.f)VisualFrameMs.Add(DeltaSeconds*1000.f);
 if(Before<3.f&&VisualElapsed>=3.f){
  FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("HQVisual-Character.png"),false,false);
 }
 if(Before<6.f&&VisualElapsed>=6.f){
  if(APlayerController* PC=GetWorld()->GetFirstPlayerController()){
   ACameraActor* Camera=GetWorld()->SpawnActor<ACameraActor>(FVector(-510,0,225),(FVector(440,0,105)-FVector(-510,0,225)).Rotation());
   if(Camera)PC->SetViewTarget(Camera);
  }
 }
 if(Before<8.f&&VisualElapsed>=8.f){
  FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("HQVisual-Office.png"),false,false);
 }
 if(FParse::Param(FCommandLine::Get(),TEXT("HQAnnexTest"))&&Before<8.55f&&VisualElapsed>=8.55f){
  if(APlayerController* PC=GetWorld()->GetFirstPlayerController()){
   ACameraActor* Camera=GetWorld()->SpawnActor<ACameraActor>(FVector(2390,0,220),(FVector(3300,0,130)-FVector(2390,0,220)).Rotation());
   if(Camera)PC->SetViewTarget(Camera);
  }
 }
 if(FParse::Param(FCommandLine::Get(),TEXT("HQAnnexTest"))&&Before<9.25f&&VisualElapsed>=9.25f){
  FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("HQVisual-Annex.png"),false,false);
 }
 if(Before<10.f&&VisualElapsed>=10.f){
  VisualFrameMs.Sort();
  const int32 N=VisualFrameMs.Num();
  const float P50=N>0?VisualFrameMs[N/2]:0.f;
  const float P95=N>0?VisualFrameMs[FMath::Min(N-1,FMath::FloorToInt(N*.95f))]:0.f;
  UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_RENDER samples=%d p50Ms=%.3f p95Ms=%.3f medianFps=%.2f"),N,P50,P95,P50>0.f?1000.f/P50:0.f);
  SetActorTickEnabled(false);
 }
}










