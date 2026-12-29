#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "HQOfficeController.generated.h"
class ACameraActor;
UCLASS()
class AJANHQ_API AHQOfficeController : public APlayerController {
 GENERATED_BODY()
 public:
 virtual void BeginPlay() override;
 virtual void SetupInputComponent() override;
 UFUNCTION(BlueprintCallable) void ToggleOverview();
 private:
 UPROPERTY() TObjectPtr<ACameraActor> OverviewCamera;
 bool bOverview=false;
 void NextAgentPage();
 void ToggleManagementPanel();
 void CycleGraphicsQuality();
 void InspectAgent();
 void OpenWebManagement();
 int32 QualityLevel=1;
};


