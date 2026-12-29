#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQDeskRoster.h"
#include "HQSeatedPreview.h"
#include "HQDeskPopulation.generated.h"

USTRUCT(BlueprintType)
struct AJANHQ_API FHQDeskPopulationSeat
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 SeatIndex=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") EHQCharacterPilotModel Model=EHQCharacterPilotModel::Elif;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") FString DisplayName;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") FString ObservedPhase=TEXT("unknown");
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bLiveProfile=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bSophiaBase=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bReady=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bTypingVisual=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bPairValidated=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bWardrobeApplied=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") FString WardrobeVariant;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 LoopsObserved=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") float MaxActorDriftCm=0.f;
};
USTRUCT(BlueprintType)
struct AJANHQ_API FHQDeskPopulationDiagnostics
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bConnected=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") bool bOfflineVisuals=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 ValidatedModels=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 StandingReserved=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 RemainingEligible=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 Ready=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 Live=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 Typing=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 WardrobeApplied=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 LoopsObserved=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") float MaxActorDriftCm=0.f;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 MissingModels=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 MissingSeats=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 SpawnFailed=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") int32 Unrendered=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Population") TArray<FHQDeskPopulationSeat> Seats;
};

/** Local read-only seated visual population; never sends requests or causes real work. */
UCLASS(BlueprintType)
class AJANHQ_API AHQDeskPopulation : public AActor
{
    GENERATED_BODY()
public:
    AHQDeskPopulation();
    UFUNCTION(BlueprintCallable, Category="HQ Desk Population")
    void Connect(AHQSnapshotBridge* InBridge,const TArray<int32>& InAvailableSeats,bool bOfflineVisuals=false);
    UFUNCTION(BlueprintPure, Category="HQ Desk Population") FHQDeskPopulationDiagnostics GetPopulationDiagnostics() const;
    UFUNCTION(BlueprintPure, Category="HQ Desk Population") TArray<int32> GetOccupiedSeats() const;
    // Controller-only profile ID; never emitted as a Blueprint property, log or public roster entry.
    bool PickVisibleProfile(const FVector& Eye,const FVector& Forward,FString& OutProfileId,float& OutDistance,float& OutFacing) const;
    static FString ResolveDeskProfileId(const TArray<FHQAgentSnapshot>& Agents,EHQCharacterPilotModel Model,const FString& PresentedName);
    virtual void Tick(float DeltaSeconds) override;
protected:
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
private:
    TWeakObjectPtr<AHQSnapshotBridge> Bridge;
    TArray<EHQCharacterPilotModel> ValidatedModels;
    TArray<int32> AvailableSeats;
    UPROPERTY(Transient) TMap<int32,TObjectPtr<AHQSeatedPreview>> SeatActors;
    TMap<int32,FHQDeskRosterEntry> SeatEntries;
    TSet<int32> FailedSeatModels;
    FHQDeskRosterSelection LastSelection;
    int32 SpawnFailed=0;
    bool bOfflineFallback=false;
    bool bLastFresh=false;
    bool bRefreshing=false;
    UFUNCTION() void Refresh();
    bool Fresh(FDateTime Now) const;
    static bool Preflight(EHQCharacterPilotModel Model);
    AHQSeatedPreview* SpawnSeat(const FHQDeskRosterEntry& Entry);
    void Reconcile(const TArray<FHQDeskRosterEntry>& Desired,FDateTime ObservedUtc);
    void ClearSeats();
};
