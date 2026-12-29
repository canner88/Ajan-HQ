#include "HQSnapshotBridge.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQSnapshotParseTest, "AjanHQ.Snapshot.ScopedReadOnlyParser",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::EngineFilter)

bool FHQSnapshotParseTest::RunTest(const FString& Parameters)
{
    const FString Portfolio = TEXT("{\"revision\":7,\"tasks\":[{\"id\":\"hq-one\",\"project\":\"agent-office\",\"title\":\"Verified\",\"role\":\"engineering\",\"priority\":\"P1\",\"status\":\"done\",\"evidenceCount\":2},{\"id\":\"other-task\",\"project\":\"other\",\"title\":\"Unrelated\"}]}");
    TArray<FHQTaskSnapshot> Tasks;
    int32 Revision = -1;
    TestTrue(TEXT("Portfolio parsed"), AHQSnapshotBridge::ParsePortfolio(Portfolio, Tasks, Revision));
    TestEqual(TEXT("Only HQ task"), Tasks.Num(), 1);
    TestEqual(TEXT("Revision"), Revision, 7);
    if (Tasks.Num() == 1) TestEqual(TEXT("Evidence count"), Tasks[0].EvidenceCount, 2);

    const FString AgentsJson = TEXT("{\"source\":\"openbot-local-db\",\"status\":\"connected\",\"observedAt\":\"2026-12-29T20:00:00.000Z\",\"agents\":[{\"id\":\"aaaaaaaaaaaaaaaaaaaaaaaa\",\"phase\":\"idle\",\"profile\":{\"id\":\"aaaaaaaaaaaaaaaaaaaaaaaa\",\"displayName\":\"Elif\",\"role\":\"QA\",\"relatedTask\":\"hq-one\"}},{\"id\":\"bbbbbbbbbbbbbbbbbbbbbbbb\",\"phase\":\"fake\",\"profile\":{\"id\":\"bbbbbbbbbbbbbbbbbbbbbbbb\",\"displayName\":\"Other\",\"role\":\"QA\",\"relatedTask\":\"other-task\"}}]}");
    TArray<FHQAgentSnapshot> Agents;
    const FDateTime Now(2026,12,29,20,0,3);
    TestTrue(TEXT("Fresh agents parsed"), AHQSnapshotBridge::ParseAgents(AgentsJson, Now, Tasks, Agents));
    TestEqual(TEXT("Agent count"), Agents.Num(), 2);
    if (Agents.Num() == 2)
    {
        TestEqual(TEXT("HQ link"), Agents[0].RelatedHQTask, FString(TEXT("hq-one")));
        TestTrue(TEXT("Other scope excluded"), Agents[1].RelatedHQTask.IsEmpty());
        TestEqual(TEXT("Unsupported phase unknown"), Agents[1].Phase, FString(TEXT("unknown")));
    }
    const FHQCompanySummary Counts=AHQSnapshotBridge::Summarize(Tasks,true,Agents,true);
    TestEqual(TEXT("Known task total"),Counts.Tasks,1);
    TestEqual(TEXT("Known done total"),Counts.Done,1);
    TestEqual(TEXT("Known blockers"),Counts.Blocked,0);
    TestEqual(TEXT("Known agent total"),Counts.Agents,2);
    TestEqual(TEXT("Unknown observed phase count"),Counts.Unknown,1);
    const FHQCompanySummary Unavailable=AHQSnapshotBridge::Summarize(Tasks,false,Agents,false);
    TestEqual(TEXT("Disconnected task count unknown"),Unavailable.Tasks,-1);
    TestEqual(TEXT("Disconnected agent count unknown"),Unavailable.Agents,-1);
    TestFalse(TEXT("Stale presence rejected"), AHQSnapshotBridge::ParseAgents(AgentsJson, Now + FTimespan::FromSeconds(60), Tasks, Agents));
    TestEqual(TEXT("Failure clears output"), Agents.Num(), 0);
    TestFalse(TEXT("Malformed portfolio rejected"), AHQSnapshotBridge::ParsePortfolio(TEXT("{}"), Tasks, Revision));
    TestEqual(TEXT("No stale task output"), Tasks.Num(), 0);
    TestEqual(TEXT("Unknown revision"), Revision, -1);
    return true;
}
#endif