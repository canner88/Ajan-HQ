#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQAgentMarkers.generated.h"
class AHQSnapshotBridge;
class UTextRenderComponent;
UCLASS()
class AJANHQ_API AHQAgentMarkers : public AActor {
 GENERATED_BODY()
 public:
 AHQAgentMarkers();
 UFUNCTION(BlueprintCallable) void Connect(AHQSnapshotBridge* InBridge);
 UFUNCTION(BlueprintCallable) void NextPage();
 UPROPERTY(BlueprintReadOnly) int32 Page=0;
 FString PickVisibleProfile(const FVector& Eye,const FVector& Forward) const;
 private:
 UPROPERTY() TObjectPtr<AHQSnapshotBridge> Bridge;
 UPROPERTY() TArray<TObjectPtr<UTextRenderComponent>> Labels;
 UFUNCTION() void Refresh();
};
