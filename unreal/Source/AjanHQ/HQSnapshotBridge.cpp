#include "HQSnapshotBridge.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "TimerManager.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

namespace
{
constexpr TCHAR PortfolioUrl[] = TEXT("http://127.0.0.1:4798/api/portfolio");
constexpr TCHAR AgentsUrl[] = TEXT("http://127.0.0.1:4798/api/openbot-presence");
constexpr int32 MaxBody = 4 * 1024 * 1024;
constexpr float PollSeconds = 5.0f;
constexpr float TimeoutSeconds = 2.0f;
constexpr double MaxSnapshotAge = 15.0;
constexpr double MaxPresenceAge = 30.0;
const FString HQProject = TEXT("agent-office");

bool ValidTaskId(const FString& Id)
{
    if (Id.Len() < 2 || Id.Len() > 80 || Id[0] < 'a' || Id[0] > 'z') return false;
    for (TCHAR C : Id) if (!((C >= 'a' && C <= 'z') || (C >= '0' && C <= '9') || C == '-')) return false;
    return true;
}
bool ValidAgentId(const FString& Id)
{
    if (Id.Len() != 24) return false;
    for (TCHAR C : Id) if (!((C >= 'a' && C <= 'f') || (C >= '0' && C <= '9'))) return false;
    return true;
}
FString ReadString(const TSharedPtr<FJsonObject>& Obj, const TCHAR* Key)
{
    FString Out;
    if (Obj.IsValid()) Obj->TryGetStringField(Key, Out);
    return Out;
}
FString SafeLabel(const FString& Value, int32 MaxChars, const TCHAR* Fallback)
{
    // Labels only; do not propagate credential-like strings or URLs.
    if (Value.Contains(TEXT("sk-")) || Value.Contains(TEXT("ghp_")) || Value.Contains(TEXT("github_pat_")) ||
        Value.Contains(TEXT("Bearer ")) || Value.Contains(TEXT("://"))) return FString(Fallback);
    FString Result;
    Result.Reserve(FMath::Min(Value.Len(), MaxChars));
    for (TCHAR C : Value)
    {
        if (Result.Len() >= MaxChars) break;
        if (C >= 32 && C != 127 && !(C >= 0x202A && C <= 0x202E) && !(C >= 0x2066 && C <= 0x2069))
            Result.AppendChar(C);
    }
    Result.TrimStartAndEndInline();
    return Result.IsEmpty() ? FString(Fallback) : Result;
}
bool ParseRoot(const FString& Json, TSharedPtr<FJsonObject>& Out)
{
    if (Json.IsEmpty() || Json.Len() > MaxBody) return false;
    const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Json);
    return FJsonSerializer::Deserialize(Reader, Out) && Out.IsValid();
}
bool ReadBoundedInt(const TSharedPtr<FJsonObject>& Obj, const TCHAR* Key, int32& Out)
{
    double Raw = -1;
    if (!Obj.IsValid() || !Obj->TryGetNumberField(Key, Raw) ||
        !FMath::IsFinite(Raw) || Raw < 0 || Raw > MAX_int32 || FMath::FloorToDouble(Raw) != Raw) return false;
    Out = static_cast<int32>(Raw);
    return true;
}
bool HasTask(const TArray<FHQTaskSnapshot>& Tasks, const FString& Id)
{
    return Tasks.ContainsByPredicate([&Id](const FHQTaskSnapshot& Task){ return Task.Id == Id; });
}
bool ResponseOK(const FHttpResponsePtr& Response, bool Success, const TCHAR* Expected)
{
    return Success && Response.IsValid() && Response->GetResponseCode() == 200 &&
        Response->GetURL() == Expected && Response->GetContent().Num() <= MaxBody;
}
void StartRequest(FHttpRequestPtr& Request, const TCHAR* URL)
{
    Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(URL);
    Request->SetVerb(TEXT("GET"));
    Request->SetHeader(TEXT("Accept"), TEXT("application/json"));
    Request->SetTimeout(TimeoutSeconds);
}
}

AHQSnapshotBridge::AHQSnapshotBridge()
{
    PrimaryActorTick.bCanEverTick = false;
}

void AHQSnapshotBridge::BeginPlay()
{
    Super::BeginPlay();
    bOfflineMode=FParse::Param(FCommandLine::Get(),TEXT("HQOffline"));
    if(bOfflineMode){PortfolioHealth=EHQSnapshotHealth::Unavailable;AgentHealth=EHQSnapshotHealth::Unavailable;NotifySnapshotChanged();return;}
    RefreshSnapshot();
    GetWorldTimerManager().SetTimer(PollTimer, this, &AHQSnapshotBridge::RefreshSnapshot, PollSeconds, true);
}

void AHQSnapshotBridge::EndPlay(const EEndPlayReason::Type Reason)
{
    GetWorldTimerManager().ClearTimer(PollTimer);
    if (PortfolioRequest.IsValid()) { PortfolioRequest->OnProcessRequestComplete().Unbind(); PortfolioRequest->CancelRequest(); PortfolioRequest.Reset(); }
    if (AgentsRequest.IsValid()) { AgentsRequest->OnProcessRequestComplete().Unbind(); AgentsRequest->CancelRequest(); AgentsRequest.Reset(); }
    Super::EndPlay(Reason);
}

void AHQSnapshotBridge::RefreshSnapshot()
{
    if (!HasActorBegunPlay()||bOfflineMode) return;
    const FDateTime Now = FDateTime::UtcNow();
    if (bPortfolioAvailable && (Now - LastPortfolioFetchUtc).GetTotalSeconds() > MaxSnapshotAge) { ClearPortfolio(); PortfolioHealth = EHQSnapshotHealth::Stale; NotifySnapshotChanged(); }
    if (bAgentsConnected && ((Now - LastAgentFetchUtc).GetTotalSeconds() > MaxSnapshotAge || (Now - AgentObservedUtc).GetTotalSeconds() > MaxPresenceAge)) { ClearAgents(); AgentHealth = EHQSnapshotHealth::Stale; NotifySnapshotChanged(); }

    if (!PortfolioRequest.IsValid())
    {
        StartRequest(PortfolioRequest, PortfolioUrl);
        PortfolioRequest->OnProcessRequestComplete().BindUObject(this, &AHQSnapshotBridge::HandlePortfolio);
        if (!PortfolioRequest->ProcessRequest()) { PortfolioRequest.Reset(); ClearPortfolio(); NotifySnapshotChanged(); }
    }
    if (!AgentsRequest.IsValid())
    {
        StartRequest(AgentsRequest, AgentsUrl);
        AgentsRequest->OnProcessRequestComplete().BindUObject(this, &AHQSnapshotBridge::HandleAgents);
        if (!AgentsRequest->ProcessRequest()) { AgentsRequest.Reset(); ClearAgents(); NotifySnapshotChanged(); }
    }
}

void AHQSnapshotBridge::ClearPortfolio()
{
    bPortfolioAvailable = false; Tasks.Reset(); Revision = -1; PortfolioHealth = EHQSnapshotHealth::Unavailable;
    FilterAgentLinks();
}
void AHQSnapshotBridge::ClearAgents()
{
    bAgentsConnected = false; Agents.Reset(); AgentHealth = EHQSnapshotHealth::Unavailable;
}
void AHQSnapshotBridge::FilterAgentLinks()
{
    for (FHQAgentSnapshot& Agent : Agents)
        if (!HasTask(Tasks, Agent.RelatedHQTask)) Agent.RelatedHQTask.Reset();
}

void AHQSnapshotBridge::HandlePortfolio(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bSuccess)
{
    if (Request != PortfolioRequest) return;
    PortfolioRequest.Reset();
    TArray<FHQTaskSnapshot> Parsed;
    int32 ParsedRevision = -1;
    if (ResponseOK(Response, bSuccess, PortfolioUrl) && ParsePortfolio(Response->GetContentAsString(), Parsed, ParsedRevision))
    {
        Tasks = MoveTemp(Parsed);
        Revision = ParsedRevision;
        LastPortfolioFetchUtc = FDateTime::UtcNow();
        bPortfolioAvailable = true;
        PortfolioHealth = EHQSnapshotHealth::Live;
        FilterAgentLinks();
    }
    else ClearPortfolio();
    NotifySnapshotChanged();
}
void AHQSnapshotBridge::HandleAgents(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bSuccess)
{
    if (Request != AgentsRequest) return;
    AgentsRequest.Reset();
    TArray<FHQAgentSnapshot> Parsed;
    const FDateTime Now = FDateTime::UtcNow();
    FDateTime Observed;
    if (ResponseOK(Response, bSuccess, AgentsUrl) && ParseAgents(Response->GetContentAsString(), Now, Tasks, Parsed, &Observed))
    {
        Agents = MoveTemp(Parsed);
        LastAgentFetchUtc = Now;
        bAgentsConnected = true;
        AgentObservedUtc = Observed;
        AgentHealth = EHQSnapshotHealth::Live;
    }
    else ClearAgents();
    NotifySnapshotChanged();
}

bool AHQSnapshotBridge::ParsePortfolio(const FString& Json, TArray<FHQTaskSnapshot>& OutTasks, int32& OutRevision)
{
    OutTasks.Reset(); OutRevision = -1;
    TSharedPtr<FJsonObject> Root;
    const TArray<TSharedPtr<FJsonValue>>* Rows = nullptr;
    int32 ParsedRevision = -1;
    if (!ParseRoot(Json, Root) || !ReadBoundedInt(Root, TEXT("revision"), ParsedRevision) ||
        !Root->TryGetArrayField(TEXT("tasks"), Rows) || !Rows || Rows->Num() > 1000) return false;

    TSet<FString> Seen;
    TArray<FHQTaskSnapshot> Parsed;
    for (const TSharedPtr<FJsonValue>& Row : *Rows)
    {
        if (!Row.IsValid() || Row->Type != EJson::Object) return false;
        const TSharedPtr<FJsonObject> Obj = Row->AsObject();
        if (ReadString(Obj, TEXT("project")) != HQProject) continue;
        FHQTaskSnapshot Task;
        Task.Id = ReadString(Obj, TEXT("id"));
        if (!ValidTaskId(Task.Id) || Seen.Contains(Task.Id)) return false;
        Seen.Add(Task.Id);
        Task.Status = ReadString(Obj, TEXT("status"));
        if (Task.Status != TEXT("queued") && Task.Status != TEXT("running") && Task.Status != TEXT("review") &&
            Task.Status != TEXT("blocked") && Task.Status != TEXT("awaiting_owner") && Task.Status != TEXT("done")) return false;
        Task.Role = ReadString(Obj, TEXT("role"));
        if (Task.Role != TEXT("elif") && Task.Role != TEXT("product") && Task.Role != TEXT("research") &&
            Task.Role != TEXT("engineering") && Task.Role != TEXT("creative") && Task.Role != TEXT("qa") &&
            Task.Role != TEXT("knowledge") && Task.Role != TEXT("operations") && Task.Role != TEXT("growth") &&
            Task.Role != TEXT("finance")) return false;
        Task.Priority = ReadString(Obj, TEXT("priority"));
        if (Task.Priority != TEXT("P0") && Task.Priority != TEXT("P1") && Task.Priority != TEXT("P2") && Task.Priority != TEXT("P3")) return false;
        Task.Title = SafeLabel(ReadString(Obj, TEXT("title")), 110, TEXT("HQ task"));
        ReadBoundedInt(Obj, TEXT("evidenceCount"), Task.EvidenceCount);
        Parsed.Add(MoveTemp(Task));
    }
    OutRevision = ParsedRevision; OutTasks = MoveTemp(Parsed);
    return true;
}

bool AHQSnapshotBridge::ParseAgents(const FString& Json, FDateTime NowUtc,
    const TArray<FHQTaskSnapshot>& HQTasks, TArray<FHQAgentSnapshot>& OutAgents, FDateTime* OutObserved)
{
    OutAgents.Reset();
    TSharedPtr<FJsonObject> Root;
    const TArray<TSharedPtr<FJsonValue>>* Rows = nullptr;
    FDateTime Observed;
    if (!ParseRoot(Json, Root) || ReadString(Root, TEXT("source")) != TEXT("openbot-local-db") ||
        ReadString(Root, TEXT("status")) != TEXT("connected") ||
        !FDateTime::ParseIso8601(*ReadString(Root, TEXT("observedAt")), Observed) ||
        !Root->TryGetArrayField(TEXT("agents"), Rows) || !Rows || Rows->Num() > 20) return false;
    const double Age = (NowUtc - Observed).GetTotalSeconds();
    if (Age < -1.0 || Age > MaxPresenceAge) return false;
    TSet<FString> Seen;
    TArray<FHQAgentSnapshot> Parsed;
    for (const TSharedPtr<FJsonValue>& Row : *Rows)
    {
        if (!Row.IsValid() || Row->Type != EJson::Object) return false;
        const TSharedPtr<FJsonObject> Obj = Row->AsObject();
        FHQAgentSnapshot Agent;
        Agent.Id = ReadString(Obj, TEXT("id"));
        if (!ValidAgentId(Agent.Id) || Seen.Contains(Agent.Id)) return false;
        Seen.Add(Agent.Id);
        const TSharedPtr<FJsonObject>* Profile = nullptr;
        const bool HasProfile = Obj->TryGetObjectField(TEXT("profile"), Profile) && Profile && Profile->IsValid();
        if (HasProfile && ReadString(*Profile, TEXT("id")) == Agent.Id)
        {
            Agent.DisplayName = SafeLabel(ReadString(*Profile, TEXT("displayName")), 64, TEXT("HQ agent"));
            Agent.Role = SafeLabel(ReadString(*Profile, TEXT("role")), 64, TEXT("Unknown"));
            const FString Avatar = ReadString(*Profile, TEXT("avatar"));
            static const TSet<FString> AllowedAvatars = {
                TEXT("aisha_formal"), TEXT("andre_casual"), TEXT("arjun_smart"), TEXT("daniel_formal"),
                TEXT("emma_casual"), TEXT("kenji_formal"), TEXT("leo_smart"), TEXT("mei_casual"),
                TEXT("olivia_smart"), TEXT("sophia_formal")
            };
            if (AllowedAvatars.Contains(Avatar)) Agent.AvatarKey = Avatar;
            const FString Link = ReadString(*Profile, TEXT("relatedTask"));
            if (ValidTaskId(Link) && HasTask(HQTasks, Link)) Agent.RelatedHQTask = Link;
        }
        else
        {
            Agent.DisplayName = TEXT("HQ agent");
            Agent.Role = TEXT("Unknown");
        }
        Agent.Phase = ReadString(Obj, TEXT("phase"));
        if (Agent.Phase != TEXT("idle") && Agent.Phase != TEXT("working") && Agent.Phase != TEXT("waiting"))
            Agent.Phase = TEXT("unknown");
        Parsed.Add(MoveTemp(Agent));
    }
    OutAgents = MoveTemp(Parsed);
    if (OutObserved) *OutObserved = Observed;
    return true;
}
FHQCompanySummary AHQSnapshotBridge::Summarize(const TArray<FHQTaskSnapshot>& InTasks, bool TasksLive,
    const TArray<FHQAgentSnapshot>& InAgents, bool AgentsLive)
{
    FHQCompanySummary S;
    if (TasksLive)
    {
        S.Tasks = InTasks.Num(); S.Queued = S.Running = S.Review = S.Blocked = S.AwaitingOwner = S.Done = 0;
        for (const FHQTaskSnapshot& T : InTasks)
        {
            if (T.Status == TEXT("queued")) ++S.Queued;
            else if (T.Status == TEXT("running")) ++S.Running;
            else if (T.Status == TEXT("review")) ++S.Review;
            else if (T.Status == TEXT("blocked")) ++S.Blocked;
            else if (T.Status == TEXT("awaiting_owner")) ++S.AwaitingOwner;
            else if (T.Status == TEXT("done")) ++S.Done;
        }
    }
    if (AgentsLive)
    {
        S.Agents = InAgents.Num(); S.Working = S.Waiting = S.Idle = S.Unknown = 0;
        for (const FHQAgentSnapshot& A : InAgents)
        {
            if (A.Phase == TEXT("working")) ++S.Working;
            else if (A.Phase == TEXT("waiting")) ++S.Waiting;
            else if (A.Phase == TEXT("idle")) ++S.Idle;
            else ++S.Unknown;
        }
    }
    return S;
}
void AHQSnapshotBridge::NotifySnapshotChanged()
{
    CompanySummary = Summarize(Tasks, bPortfolioAvailable, Agents, bAgentsConnected);
    OnSnapshotChanged.Broadcast();
}
