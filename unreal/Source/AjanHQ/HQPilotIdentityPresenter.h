#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQCharacterPilot.h"
#include "HQSnapshotBridge.h"
#include "HQPilotIdentityPresenter.generated.h"

class UTextRenderComponent;

USTRUCT(BlueprintType)
struct AJANHQ_API FHQPilotIdentity
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") EHQCharacterPilotModel Model = EHQCharacterPilotModel::Elif;
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") FString DisplayName;
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") FString ObservedPhase = TEXT("unknown");
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") bool bLiveProfile = false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") FString MotionLabel = TEXT("Hareket simulasyonu");
};

/** Visual identity projection only. No provider action or movement command. */
UCLASS(BlueprintType)
class AJANHQ_API AHQPilotIdentityPresenter : public AActor
{
    GENERATED_BODY()
public:
    AHQPilotIdentityPresenter();
    UPROPERTY(BlueprintReadOnly, Category="HQ Pilot Identity") TArray<FHQPilotIdentity> Identities;
    UFUNCTION(BlueprintCallable, Category="HQ Pilot Identity")
    void Connect(AHQSnapshotBridge* InBridge, const TArray<AHQCharacterPilot*>& InPilots, bool bWorldLabels = true);
    static TArray<FHQPilotIdentity> SelectIdentities(const TArray<FHQAgentSnapshot>& Agents,
        bool bConnected, FDateTime ObservedUtc, FDateTime NowUtc);
protected:
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
private:
    TWeakObjectPtr<AHQSnapshotBridge> Bridge;
    TArray<TWeakObjectPtr<AHQCharacterPilot>> Pilots;
    UPROPERTY(Transient) TArray<TObjectPtr<UTextRenderComponent>> Labels;
    UFUNCTION() void Refresh();
    void ClearLabels();
};
