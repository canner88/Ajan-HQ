#pragma once
#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "HQStatusHUD.generated.h"
class AHQSnapshotBridge;
UCLASS()
class AJANHQ_API AHQStatusHUD : public AHUD {
 GENERATED_BODY()
 public:
 virtual void DrawHUD() override;
 void ToggleManagement(){bManagementExpanded=!bManagementExpanded;bShowHUD=true;}
 void SelectAgent(const FString& Id){SelectedAgentId=Id;bShowHUD=true;}
 private:
 TWeakObjectPtr<AHQSnapshotBridge> Bridge;
 FString SelectedAgentId;
 bool bManagementExpanded=false;
};

