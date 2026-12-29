#include "HQGameMode.h"
#include "HQExplorer.h"
#include "HQOfficeController.h"
#include "HQStatusHUD.h"
#include "HQOfficeScene.h"
#include "HQSnapshotBridge.h"
#include "HQAgentMarkers.h"
#include "HQCharacterPilot.h"
#include "HQPilotIdentityPresenter.h"
#include "HQSeatedPreview.h"
#include "HQDeskPopulation.h"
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
 const bool bDeskTest=FParse::Param(FCommandLine::Get(),TEXT("HQDeskPopulationTest"));
 const bool bDeskMode=bDeskTest||FParse::Param(FCommandLine::Get(),TEXT("HQDeskPopulation"))||(!FParse::Param(FCommandLine::Get(),TEXT("HQNoDeskPopulation"))&&!FParse::Param(FCommandLine::Get(),TEXT("HQObstacleTest"))&&!FParse::Param(FCommandLine::Get(),TEXT("HQSeatTest")));
 if(!bDeskMode){AHQAgentMarkers* Markers=GetWorld()->SpawnActor<AHQAgentMarkers>(FVector::ZeroVector,FRotator::ZeroRotator,Params);if(Markers)Markers->Connect(Snapshot);}
 Super::StartPlay();
 // A visual pilot, not a claim that Elif or an OpenBot agent is currently working.
 // Scene components register in StartPlay; wait for the physics scene to receive
 // their instance bodies before querying floor or capsule collision.
 const auto PilotRef=MakeShared<TWeakObjectPtr<AHQCharacterPilot>>();
 const auto Population=MakeShared<TArray<TWeakObjectPtr<AHQCharacterPilot>>>();
 const auto SeatRef=MakeShared<TWeakObjectPtr<AHQSeatedPreview>>();
 const auto DeskRef=MakeShared<TWeakObjectPtr<AHQDeskPopulation>>();
 struct FDeskPhaseQA{TWeakObjectPtr<AHQSeatedPreview> Actor;bool FirstTyping=false,WaitingIdle=false,SecondTyping=false,StaleIdle=false;};
 const auto PhaseQA=MakeShared<FDeskPhaseQA>();
 const bool bDeskPhaseTest=FParse::Param(FCommandLine::Get(),TEXT("HQDeskPhaseTest"));
 const bool bObstacle=FParse::Param(FCommandLine::Get(),TEXT("HQObstacleTest"));
 const bool bFullPopulationTest=FParse::Param(FCommandLine::Get(),TEXT("HQFullPopulationTest"));
 const bool bPopulationTest=bFullPopulationTest||FParse::Param(FCommandLine::Get(),TEXT("HQPopulationTest"));
 const bool bIdleTest=FParse::Param(FCommandLine::Get(),TEXT("HQIdleTest"));
 const bool bAnnexTest=FParse::Param(FCommandLine::Get(),TEXT("HQAnnexTest"));
 const bool bOffline=FParse::Param(FCommandLine::Get(),TEXT("HQOffline"));
 const bool bSeatTest=FParse::Param(FCommandLine::Get(),TEXT("HQSeatTest"));
 const TWeakObjectPtr<AHQSnapshotBridge> IdentityBridge(Snapshot);
 FTimerHandle PilotStart;
 GetWorldTimerManager().SetTimer(PilotStart,FTimerDelegate::CreateWeakLambda(this,[this,Params,PilotRef,Population,bObstacle,IdentityBridge,SeatRef,bSeatTest,DeskRef,bDeskMode,bOffline,PhaseQA,bDeskPhaseTest](){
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
  if(bSeatTest){
   FVector Floor=AHQOfficeScene::AgentSeatTransform(0).GetLocation();Floor.Z=0.f;
   const FTransform SeatTransform(FRotator::ZeroRotator,Floor);
   AHQSeatedPreview* Seat=GetWorld()->SpawnActorDeferred<AHQSeatedPreview>(AHQSeatedPreview::StaticClass(),SeatTransform,nullptr,nullptr,ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
   if(Seat&&Seat->ConfigureSeat(0,true)){Seat->FinishSpawning(SeatTransform);*SeatRef=Seat;}else if(Seat)Seat->Destroy();
  }
  if(bDeskMode&&!bObstacle&&!bSeatTest){
   if(AHQDeskPopulation* Desk=GetWorld()->SpawnActor<AHQDeskPopulation>(FVector::ZeroVector,FRotator::ZeroRotator,Params)){
    TArray<int32> Seats;for(int32 Index=0;Index<11;++Index)Seats.Add(Index);
    Desk->Connect(IdentityBridge.Get(),Seats,true);*DeskRef=Desk;
   }
  }
  if(bDeskPhaseTest&&bOffline){
   FVector Floor=AHQOfficeScene::AgentSeatTransform(11).GetLocation();Floor.Z=0.f;
   const FTransform TestSeatTransform(FRotator::ZeroRotator,Floor);
   AHQSeatedPreview* TestSeat=GetWorld()->SpawnActorDeferred<AHQSeatedPreview>(AHQSeatedPreview::StaticClass(),TestSeatTransform,nullptr,nullptr,ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
   if(TestSeat&&TestSeat->ConfigureSeatForModel(11,EHQCharacterPilotModel::Elif,false)){
    TestSeat->FinishSpawning(TestSeatTransform);PhaseQA->Actor=TestSeat;
    const auto Schedule=[this,PhaseQA](float Delay,int32 Step){
     FTimerHandle T;GetWorldTimerManager().SetTimer(T,FTimerDelegate::CreateWeakLambda(this,[PhaseQA,Step](){
      if(!PhaseQA->Actor.IsValid())return;AHQSeatedPreview* A=PhaseQA->Actor.Get();
      const FDateTime Now=FDateTime::UtcNow();
      // Explicit isolated synthetic QA only. No provider request or real identity.
      if(Step==0){A->SetObservedPhase(TEXT("working"),true,Now,TEXT("QA visual"));PhaseQA->FirstTyping=A->GetSeatedDiagnostics().bTypingVisual;}
      if(Step==1){A->SetObservedPhase(TEXT("waiting"),true,Now,TEXT("QA visual"));PhaseQA->WaitingIdle=!A->GetSeatedDiagnostics().bTypingVisual;}
      if(Step==2){A->SetObservedPhase(TEXT("working"),true,Now,TEXT("QA visual"));PhaseQA->SecondTyping=A->GetSeatedDiagnostics().bTypingVisual;}
      if(Step==3){A->SetObservedPhase(TEXT("working"),true,Now-FTimespan::FromSeconds(35),TEXT("QA visual"));const auto D=A->GetSeatedDiagnostics();PhaseQA->StaleIdle=!D.bTypingVisual&&!D.bLiveProfile;}
     }),Delay,false);
    };
    Schedule(1.f,0);Schedule(3.f,1);Schedule(5.f,2);Schedule(7.f,3);
   }else if(TestSeat)TestSeat->Destroy();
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
      const FVector Eye=bSeatTest?FVector(-205,-300,142):FVector(-730,-70,145);
   const FVector Aim=bSeatTest?FVector(-48,-435,80):FVector(-950,0,100);
   ACameraActor* Camera=GetWorld()->SpawnActor<ACameraActor>(Eye,(Aim-Eye).Rotation(),Params);
   if(Camera)PC->SetViewTarget(Camera);
  }
 }
  UE_LOG(LogTemp,Display,TEXT("AjanHQ: native office and local snapshot bridge started (no task dispatch)."));
 if(FParse::Param(FCommandLine::Get(),TEXT("HQSmokeTest"))){
  TWeakObjectPtr<AHQOfficeScene> SceneRef(Office);TWeakObjectPtr<AHQSnapshotBridge> BridgeRef(Snapshot);
  FTimerHandle Smoke;
  GetWorldTimerManager().SetTimer(Smoke,FTimerDelegate::CreateLambda([SceneRef,BridgeRef,PilotRef,Population,bObstacle,bPopulationTest,bFullPopulationTest,bIdleTest,bAnnexTest,bOffline,bSeatTest,SeatRef,bDeskTest,DeskRef,bDeskPhaseTest,PhaseQA](){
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
   bool bSeatPass=true;
   if(bSeatTest){
    const FHQSeatedDiagnostics P=SeatRef->IsValid()?SeatRef->Get()->GetSeatedDiagnostics():FHQSeatedDiagnostics();
    const bool Hip=FMath::Abs(P.Hips.X-14.f)<3.f&&FMath::Abs(P.Hips.Z-60.6f)<3.f;
    const bool Ankles=FMath::Abs(P.LeftAnkle.X-45.f)<3.f&&FMath::Abs(P.RightAnkle.X-45.f)<3.f;
    const auto Hand=[&](const FVector& V){return V.X>45.f&&V.X<80.f&&V.Z>75.f&&V.Z<96.f;};
    bSeatPass=P.bReady&&P.bPoseSampled&&P.bLooping&&P.bTorsoCollision&&P.BoneCount==81&&P.LoopsObserved>=1&&P.MaxActorDriftCm<.05f&&Hip&&Ankles&&Hand(P.LeftHand)&&Hand(P.RightHand);
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_SEATED pass=%d ready=%d loops=%d drift=%.3f hip=%s Lankle=%s Rankle=%s Lhand=%s Rhand=%s"),bSeatPass,P.bReady,P.LoopsObserved,P.MaxActorDriftCm,*P.Hips.ToCompactString(),*P.LeftAnkle.ToCompactString(),*P.RightAnkle.ToCompactString(),*P.LeftHand.ToCompactString(),*P.RightHand.ToCompactString());
   }
   bool bDeskPass=true;
   if(bDeskTest){
    const FHQDeskPopulationDiagnostics P=DeskRef->IsValid()?DeskRef->Get()->GetPopulationDiagnostics():FHQDeskPopulationDiagnostics();
    int32 Working=0;bool Pairs=true;TSet<int32> UniqueSeats;TSet<FString> Names;
    for(const FHQDeskPopulationSeat& Seat:P.Seats){
     Pairs&=Seat.bReady&&Seat.bPairValidated&&Seat.LoopsObserved>=1&&Seat.MaxActorDriftCm<.05f;
     UniqueSeats.Add(Seat.SeatIndex);if(Seat.bLiveProfile){Names.Add(Seat.DisplayName);if(Seat.ObservedPhase==TEXT("working"))++Working;}
    }
    bDeskPass=P.ValidatedModels==10&&P.Ready==11&&UniqueSeats.Num()==11&&P.WardrobeApplied==11&&Pairs&&P.SpawnFailed==0&&P.MaxActorDriftCm<.05f&&P.Typing==Working
       &&(bOffline?(!P.bConnected&&P.Live==0&&P.Typing==0&&P.bOfflineVisuals):(P.bConnected&&P.Live==11&&Names.Num()==11&&P.StandingReserved==9&&P.RemainingEligible==11&&P.Unrendered==0));
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_DESKS pass=%d models=%d ready=%d live=%d typing=%d wardrobe=%d loops=%d drift=%.3f missed=%d standing=%d eligible=%d uniqueSeats=%d uniqueLiveNames=%d"),bDeskPass,P.ValidatedModels,P.Ready,P.Live,P.Typing,P.WardrobeApplied,P.LoopsObserved,P.MaxActorDriftCm,P.Unrendered,P.StandingReserved,P.RemainingEligible,UniqueSeats.Num(),Names.Num());
   }
   bool bPhasePass=true;
   if(bDeskPhaseTest){
    const auto PhaseDiag=PhaseQA->Actor.IsValid()?PhaseQA->Actor->GetSeatedDiagnostics():FHQSeatedDiagnostics();
    bPhasePass=bOffline&&PhaseDiag.bReady&&PhaseDiag.bPairValidated&&PhaseQA->FirstTyping&&PhaseQA->WaitingIdle&&PhaseQA->SecondTyping&&PhaseQA->StaleIdle&&!PhaseDiag.bLiveProfile&&!PhaseDiag.bTypingVisual&&PhaseDiag.ClipSwitches>=3;
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_PHASE_QA synthetic=1 pass=%d working=%d waitingIdle=%d resumed=%d staleIdle=%d switches=%d"),bPhasePass,PhaseQA->FirstTyping,PhaseQA->WaitingIdle,PhaseQA->SecondTyping,PhaseQA->StaleIdle,PhaseDiag.ClipSwitches);
   }
   bool bPickPass=true;
   if(FParse::Param(FCommandLine::Get(),TEXT("HQPickTest"))){
    bool FoundDesk=false,FoundStanding=false;
    const auto IsActual=[B](const FString& Id){return B&&B->Agents.ContainsByPredicate([&](const FHQAgentSnapshot& A){return A.Id==Id;});};
    if(W&&DeskRef->IsValid())for(TActorIterator<AHQSeatedPreview> It(W);It&&!FoundDesk;++It){
     if(!It->GetSeatedDiagnostics().bLiveProfile)continue;
     const FVector Loc=It->GetActorLocation(),Target=Loc+FVector(12,0,125);
     for(float Side:{-1.f,1.f}){const FVector Eye=Loc+FVector(-70,Side*150.f,140);FString Id;float Dist=0,Facing=0;if(DeskRef->Get()->PickVisibleProfile(Eye,(Target-Eye).GetSafeNormal(),Id,Dist,Facing)&&IsActual(Id)){FoundDesk=true;break;}}
    }
    if(W)for(TActorIterator<AHQPilotIdentityPresenter> Presenter(W);Presenter&&!FoundStanding;++Presenter){
     for(const auto& Ref:*Population){if(!Ref.IsValid())continue;
      const FVector Loc=Ref->GetActorLocation(),Target=Loc+FVector(0,0,35);
      for(float Side:{-1.f,1.f}){const FVector Eye=Loc+FVector(0,Side*150.f,45);FString Id;float Dist=0,Facing=0;if(Presenter->PickVisibleProfile(Eye,(Target-Eye).GetSafeNormal(),Id,Dist,Facing)&&IsActual(Id)){FoundStanding=true;break;}}
      if(FoundStanding)break;
     }
    }
    bPickPass=!bOffline&&FoundDesk&&FoundStanding;
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_PICK pass=%d seated=%d standing=%d"),bPickPass,FoundDesk,FoundStanding);
   }
   const bool bPass=bScene&&Pawn&&Instances>100&&bFloor&&bAnnexPass&&bSeatPass&&bDeskPass&&bPhasePass&&bPickPass&&bData&&bPilot&&bPopulationPass;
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
  FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(FParse::Param(FCommandLine::Get(),TEXT("HQSeatTest"))?TEXT("HQVisual-Seated.png"):TEXT("HQVisual-Character.png")),false,false);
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
















