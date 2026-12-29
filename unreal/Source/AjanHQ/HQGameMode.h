#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "HQGameMode.generated.h"
class APlayerStart;
UCLASS()
class AJANHQ_API AHQGameMode : public AGameModeBase {
 GENERATED_BODY()
 public:
 AHQGameMode();
 virtual void StartPlay() override;
 virtual void Tick(float DeltaSeconds) override;
 virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
 private:
 UPROPERTY() TObjectPtr<APlayerStart> OfficeStart;
 bool bVisualQA=false;
 float VisualElapsed=0.f;
 TArray<float> VisualFrameMs;
};
