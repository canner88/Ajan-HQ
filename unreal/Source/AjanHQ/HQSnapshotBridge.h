#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Interfaces/IHttpRequest.h"
#include "HQSnapshotBridge.generated.h"

USTRUCT(BlueprintType)
struct AJANHQ_API FHQTaskSnapshot
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Id;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Title;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Role;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Priority;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Status;
    // -1 means unavailable, never inferred as zero.
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 EvidenceCount = -1;
};

USTRUCT(BlueprintType)
struct AJANHQ_API FHQAgentSnapshot
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Id;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString DisplayName;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Role;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString Phase;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString RelatedHQTask;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FString AvatarKey; // fixed allowlist; no asset paths
};

UENUM(BlueprintType)
enum class EHQSnapshotHealth : uint8 { NotChecked, Live, Stale, Unavailable };

USTRUCT(BlueprintType)
struct AJANHQ_API FHQCompanySummary
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Tasks = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Queued = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Running = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Review = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Blocked = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 AwaitingOwner = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Done = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Agents = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Working = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Waiting = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Idle = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Unknown = -1;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FHQSnapshotChanged);

/** Loopback-only read-only snapshot consumer. No provider, queue, or dispatch operations. */
UCLASS(BlueprintType)
class AJANHQ_API AHQSnapshotBridge : public AActor
{
    GENERATED_BODY()
public:
    AHQSnapshotBridge();

    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") TArray<FHQTaskSnapshot> Tasks;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") TArray<FHQAgentSnapshot> Agents;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") bool bPortfolioAvailable = false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") bool bAgentsConnected = false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FDateTime LastPortfolioFetchUtc;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FDateTime LastAgentFetchUtc;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") int32 Revision = -1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") EHQSnapshotHealth PortfolioHealth = EHQSnapshotHealth::NotChecked;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") EHQSnapshotHealth AgentHealth = EHQSnapshotHealth::NotChecked;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FDateTime AgentObservedUtc;
    UPROPERTY(BlueprintReadOnly, Category="HQ Snapshot") FHQCompanySummary CompanySummary;
    UPROPERTY(BlueprintAssignable, Category="HQ Snapshot") FHQSnapshotChanged OnSnapshotChanged;

    UFUNCTION(BlueprintCallable, Category="HQ Snapshot") void RefreshSnapshot();

    // Pure bounded parsers, shared with independent automation tests.
    static bool ParsePortfolio(const FString& Json, TArray<FHQTaskSnapshot>& OutTasks, int32& OutRevision);
    static bool ParseAgents(const FString& Json, FDateTime NowUtc, const TArray<FHQTaskSnapshot>& HQTasks,
        TArray<FHQAgentSnapshot>& OutAgents, FDateTime* OutObserved = nullptr);
    static FHQCompanySummary Summarize(const TArray<FHQTaskSnapshot>& InTasks, bool TasksLive,
        const TArray<FHQAgentSnapshot>& InAgents, bool AgentsLive);

protected:
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
    FTimerHandle PollTimer;
 bool bOfflineMode=false;
    FHttpRequestPtr PortfolioRequest;
    FHttpRequestPtr AgentsRequest;
    void HandlePortfolio(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bSuccess);
    void HandleAgents(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bSuccess);
    void ClearPortfolio();
    void ClearAgents();
    void FilterAgentLinks();
    void NotifySnapshotChanged();
};
