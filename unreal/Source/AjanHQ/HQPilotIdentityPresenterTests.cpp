#include "HQPilotIdentityPresenter.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQPilotIdentityTest, "AjanHQ.Snapshot.PilotIdentity",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::EngineFilter)

bool FHQPilotIdentityTest::RunTest(const FString& Parameters)
{
    const FDateTime Now(2026,12,29,20,0,3);
    const FString Json=TEXT("{\"source\":\"openbot-local-db\",\"status\":\"connected\",\"observedAt\":\"2026-12-29T20:00:00Z\",\"agents\":[{\"id\":\"bbbbbbbbbbbbbbbbbbbbbbbb\",\"phase\":\"working\",\"profile\":{\"id\":\"bbbbbbbbbbbbbbbbbbbbbbbb\",\"displayName\":\"Second\",\"avatar\":\"aisha_formal\"}},{\"id\":\"aaaaaaaaaaaaaaaaaaaaaaaa\",\"phase\":\"idle\",\"profile\":{\"id\":\"aaaaaaaaaaaaaaaaaaaaaaaa\",\"displayName\":\"First\",\"avatar\":\"aisha_formal\"}},{\"id\":\"cccccccccccccccccccccccc\",\"phase\":\"waiting\",\"profile\":{\"id\":\"cccccccccccccccccccccccc\",\"displayName\":\"Daniel Test\",\"avatar\":\"daniel_formal\"}},{\"id\":\"dddddddddddddddddddddddd\",\"phase\":\"idle\",\"profile\":{\"id\":\"dddddddddddddddddddddddd\",\"displayName\":\"Untrusted\",\"avatar\":\"/Game/ArbitraryAsset\"}}]}");
    TArray<FHQAgentSnapshot> Agents;
    FDateTime Observed;
    TestTrue(TEXT("Fresh validated source"), AHQSnapshotBridge::ParseAgents(Json,Now,{},Agents,&Observed));
    TestEqual(TEXT("Avatar allowlist"),Agents.Num(),4);
    if (Agents.Num()==4) {TestEqual(TEXT("Known avatar"),Agents[0].AvatarKey,FString(TEXT("aisha_formal")));TestTrue(TEXT("Arbitrary avatar dropped"),Agents[3].AvatarKey.IsEmpty());}
    const TArray<FHQPilotIdentity> Views=AHQPilotIdentityPresenter::SelectIdentities(Agents,true,Observed,Now);
    TestEqual(TEXT("Ten visual slots"),Views.Num(),10);
    if (Views.Num()==10)
    {
        TestFalse(TEXT("Elif is not provider persona"),Views[0].bLiveProfile);
        TestEqual(TEXT("Deterministic candidate"),Views[1].DisplayName,FString(TEXT("First")));
        TestEqual(TEXT("Actual phase separate"),Views[1].ObservedPhase,FString(TEXT("idle")));
        TestTrue(TEXT("Daniel mapped"),Views[2].bLiveProfile);
        TestFalse(TEXT("Arbitrary key cannot map Kenji"),Views[3].bLiveProfile);
        TestTrue(TEXT("Motion explicitly simulated"),Views[1].MotionLabel.Contains(TEXT("simulasyonu")));
    }
    const TArray<FHQPilotIdentity> Stale=AHQPilotIdentityPresenter::SelectIdentities(Agents,true,Observed,Now+FTimespan::FromSeconds(90));
    TestFalse(TEXT("Stale profile removed"),Stale[1].bLiveProfile);
    TestEqual(TEXT("Stale phase unknown"),Stale[1].ObservedPhase,FString(TEXT("unknown")));
    const TArray<FHQPilotIdentity> Offline=AHQPilotIdentityPresenter::SelectIdentities(Agents,false,Observed,Now);
    TestFalse(TEXT("Offline identity removed"),Offline[2].bLiveProfile);
    if (Agents.Num()==4) {Agents[1].Id=Agents[0].Id;const auto Duplicate=AHQPilotIdentityPresenter::SelectIdentities(Agents,true,Observed,Now);TestFalse(TEXT("Duplicate ID rejected"),Duplicate[1].bLiveProfile);}
    // Nine synthetic profiles deliberately avoid any actual profile IDs. Ten visual slots,
    // but Elif remains a visual coordinator rather than a claimed live identity.
    const TCHAR* AllKeys[]={TEXT("aisha_formal"),TEXT("daniel_formal"),TEXT("kenji_formal"),
        TEXT("andre_casual"),TEXT("arjun_smart"),TEXT("emma_casual"),TEXT("leo_smart"),TEXT("mei_casual"),TEXT("olivia_smart")};
    const EHQCharacterPilotModel AllModels[]={EHQCharacterPilotModel::Elif,EHQCharacterPilotModel::Aisha,
        EHQCharacterPilotModel::Daniel,EHQCharacterPilotModel::Kenji,EHQCharacterPilotModel::Andre,
        EHQCharacterPilotModel::Arjun,EHQCharacterPilotModel::Emma,EHQCharacterPilotModel::Leo,
        EHQCharacterPilotModel::Mei,EHQCharacterPilotModel::Olivia};
    FString Full=TEXT("{\"source\":\"openbot-local-db\",\"status\":\"connected\",\"observedAt\":\"2026-12-29T20:00:00Z\",\"agents\":[");
    for(int32 I=8;I>=0;--I)
    {
        const FString Id=FString::Printf(TEXT("%024d"),I+1);
        if(I!=8)Full+=TEXT(",");
        Full+=FString::Printf(TEXT("{\"id\":\"%s\",\"phase\":\"idle\",\"profile\":{\"id\":\"%s\",\"displayName\":\"Test %d\",\"avatar\":\"%s\"}}"),*Id,*Id,I+1,AllKeys[I]);
    }
    Full+=TEXT("]}");
    TArray<FHQAgentSnapshot> AllAgents;
    TestTrue(TEXT("All nine avatar categories parse"),AHQSnapshotBridge::ParseAgents(Full,Now,{},AllAgents,&Observed));
    const auto FullViews=AHQPilotIdentityPresenter::SelectIdentities(AllAgents,true,Observed,Now);
    TestEqual(TEXT("All ten slots"),FullViews.Num(),10);
    if(FullViews.Num()==10)
    {
        TestFalse(TEXT("Elif never mapped"),FullViews[0].bLiveProfile);
        TSet<FString> Names;
        for(int32 I=1;I<10;++I)
        {
            TestTrue(TEXT("Exact model order"),FullViews[I].Model==AllModels[I]);
            TestTrue(TEXT("Each avatar maps"),FullViews[I].bLiveProfile);
            TestEqual(TEXT("Correct distinct profile"),FullViews[I].DisplayName,FString::Printf(TEXT("Test %d"),I));
            Names.Add(FullViews[I].DisplayName);
        }
        TestEqual(TEXT("Distinct profiles"),Names.Num(),9);
    }
    const auto FullStale=AHQPilotIdentityPresenter::SelectIdentities(AllAgents,true,Observed,Now+FTimespan::FromSeconds(60));
    TestFalse(TEXT("No stale mapped identities"),FullStale.ContainsByPredicate([](const FHQPilotIdentity& View){return View.bLiveProfile;}));
    return true;
}
#endif