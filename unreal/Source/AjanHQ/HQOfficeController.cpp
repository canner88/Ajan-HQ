#include "HQOfficeController.h"
#include "Camera/CameraActor.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Components/InputComponent.h"
#include "HQAgentMarkers.h"
#include "HQDeskPopulation.h"
#include "HQPilotIdentityPresenter.h"
#include "HQOfficeScene.h"
#include "HAL/PlatformProcess.h"
#include "HQStatusHUD.h"
#include "Engine/Engine.h"
#include "GameFramework/HUD.h"
#include "GameFramework/GameUserSettings.h"
void AHQOfficeController::BeginPlay(){Super::BeginPlay();SetInputMode(FInputModeGameOnly());bShowMouseCursor=false;}
void AHQOfficeController::SetupInputComponent(){Super::SetupInputComponent();InputComponent->BindAction("Overview",IE_Pressed,this,&AHQOfficeController::ToggleOverview);InputComponent->BindAction("NextAgentPage",IE_Pressed,this,&AHQOfficeController::NextAgentPage);InputComponent->BindAction("ManagementPanel",IE_Pressed,this,&AHQOfficeController::ToggleManagementPanel);InputComponent->BindAction("GraphicsQuality",IE_Pressed,this,&AHQOfficeController::CycleGraphicsQuality);InputComponent->BindAction("InspectAgent",IE_Pressed,this,&AHQOfficeController::InspectAgent);InputComponent->BindAction("WebManagement",IE_Pressed,this,&AHQOfficeController::OpenWebManagement);}
void AHQOfficeController::ToggleOverview(){
 if(!GetPawn())return;
 if(bOverview){for(TActorIterator<AHQOfficeScene> It(GetWorld());It;++It){It->SetOverview(false);break;}SetViewTargetWithBlend(GetPawn(),.35f);SetIgnoreMoveInput(false);SetIgnoreLookInput(false);bOverview=false;return;}
 if(!OverviewCamera){
  OverviewCamera=GetWorld()->SpawnActor<ACameraActor>(FVector(-2500,-2800,4000),(FVector(1075,0,50)-FVector(-2500,-2800,4000)).Rotation());
 }
 if(OverviewCamera){for(TActorIterator<AHQOfficeScene> It(GetWorld());It;++It){It->SetOverview(true);break;}SetIgnoreMoveInput(true);SetIgnoreLookInput(true);SetViewTargetWithBlend(OverviewCamera,.35f);bOverview=true;}
}
void AHQOfficeController::NextAgentPage(){for(TActorIterator<AHQAgentMarkers> It(GetWorld());It;++It){It->NextPage();break;}}

void AHQOfficeController::ToggleManagementPanel(){if(AHQStatusHUD* Hud=Cast<AHQStatusHUD>(GetHUD()))Hud->ToggleManagement();}
void AHQOfficeController::CycleGraphicsQuality(){
 UGameUserSettings* Settings=GEngine?GEngine->GetGameUserSettings():nullptr;
 if(!Settings)return;
 QualityLevel=(QualityLevel+1)%3;
 Settings->SetOverallScalabilityLevel(QualityLevel==0?0:QualityLevel==1?1:3);
 Settings->SetResolutionScaleValueEx(QualityLevel==0?55.f:QualityLevel==1?75.f:100.f);
 Settings->SetFrameRateLimit(QualityLevel==0?30.f:60.f);
 Settings->ApplyNonResolutionSettings();
 Settings->SaveSettings();
 const TCHAR* Name=QualityLevel==0?TEXT("Ekonomik"):QualityLevel==1?TEXT("Dengeli"):TEXT("Kaliteli");
 if(GEngine)GEngine->AddOnScreenDebugMessage(-1,3.f,FColor::Orange,FString::Printf(TEXT("Grafik kalitesi: %s"),Name));
 UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_QUALITY preset=%d"),QualityLevel);
}

void AHQOfficeController::InspectAgent(){
 if(bOverview)return;
 FVector Eye;FRotator Angle;GetPlayerViewPoint(Eye,Angle);
 AHQStatusHUD* Hud=Cast<AHQStatusHUD>(GetHUD());if(!Hud)return;
 FString BestId;float BestDistance=MAX_flt,BestFacing=-1.f;
 const auto Consider=[&](const FString& Id,float Distance,float Facing){
  if(!Id.IsEmpty()&&(Facing>BestFacing+.005f||(FMath::IsNearlyEqual(Facing,BestFacing,.005f)&&Distance<BestDistance))){BestId=Id;BestDistance=Distance;BestFacing=Facing;}
 };
 for(TActorIterator<AHQDeskPopulation> It(GetWorld());It;++It){FString Id;float D=0,F=0;if(It->PickVisibleProfile(Eye,Angle.Vector(),Id,D,F))Consider(Id,D,F);}
 for(TActorIterator<AHQPilotIdentityPresenter> It(GetWorld());It;++It){FString Id;float D=0,F=0;if(It->PickVisibleProfile(Eye,Angle.Vector(),Id,D,F))Consider(Id,D,F);}
 if(BestId.IsEmpty())for(TActorIterator<AHQAgentMarkers> It(GetWorld());It;++It){BestId=It->PickVisibleProfile(Eye,Angle.Vector());break;}
 Hud->SelectAgent(BestId);
}



void AHQOfficeController::OpenWebManagement(){
 // Explicit user keypress only; no remote request, credential or task dispatch.
 FString Error;FPlatformProcess::LaunchURL(TEXT("http://127.0.0.1:4798/shared-office/"),nullptr,&Error);
 if(!Error.IsEmpty()&&GEngine)GEngine->AddOnScreenDebugMessage(-1,4.f,FColor::Orange,TEXT("Web Light acilamadi. Yerel sunucuyu baslatin."));
}

