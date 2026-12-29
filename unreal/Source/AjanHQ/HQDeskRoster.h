#pragma once
#include "CoreMinimal.h"
#include "HQCharacterPilot.h"
#include "HQSnapshotBridge.h"
#include "HQDeskRoster.generated.h"

USTRUCT(BlueprintType)
struct AJANHQ_API FHQDeskRosterEntry
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") int32 SeatIndex=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") EHQCharacterPilotModel Model=EHQCharacterPilotModel::Elif;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") FString DisplayName;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") FString ObservedPhase=TEXT("unknown");
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") bool bLiveProfile=false;
    // This indicates shared MIT Sophia base mesh, never an Elif provider/person identity.
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") bool bSophiaBase=false;
};
USTRUCT(BlueprintType)
struct AJANHQ_API FHQDeskRosterSelection
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") bool bConnected=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") int32 StandingReserved=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") int32 RemainingEligible=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") int32 MissingModel=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") int32 MissingSeat=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Desk Roster") TArray<FHQDeskRosterEntry> Entries;
};
/** Pure projection; provider identities are internal matching keys only, never output. */
struct AJANHQ_API FHQDeskRoster
{
    static FHQDeskRosterSelection SelectDeskRoster(const TArray<FHQAgentSnapshot>& Agents,
        bool bConnected,FDateTime ObservedUtc,FDateTime NowUtc,
        const TArray<EHQCharacterPilotModel>& AvailableModels,const TArray<int32>& AvailableSeats);
};
