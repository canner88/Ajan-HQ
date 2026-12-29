#include "HQDeskRoster.h"
#include "HQSeatedPreview.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQDeskRosterTest,"AjanHQ.Snapshot.DeskRoster",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::EngineFilter)
bool FHQDeskRosterTest::RunTest(const FString& Parameters)
{
    const FDateTime Now(2026,12,29,20,0,3);
    const FDateTime Observed=Now-FTimespan::FromSeconds(3);
    const TCHAR* Keys[]={TEXT("aisha_formal"),TEXT("daniel_formal"),TEXT("kenji_formal"),TEXT("andre_casual"),TEXT("arjun_smart"),
        TEXT("emma_casual"),TEXT("leo_smart"),TEXT("mei_casual"),TEXT("olivia_smart"),TEXT("sophia_formal")};
    const TArray<EHQCharacterPilotModel> Models={EHQCharacterPilotModel::Elif,EHQCharacterPilotModel::Aisha,EHQCharacterPilotModel::Daniel,
        EHQCharacterPilotModel::Kenji,EHQCharacterPilotModel::Andre,EHQCharacterPilotModel::Arjun,EHQCharacterPilotModel::Emma,
        EHQCharacterPilotModel::Leo,EHQCharacterPilotModel::Mei,EHQCharacterPilotModel::Olivia};
    TArray<FHQAgentSnapshot> Agents;
    int32 N=0;
    // 17 standing-compatible records (8 pairs and Andre single), plus three Sophia.
    for(int32 K=9;K>=0;--K)
        for(int32 J=0;J<(K==9?3:K==3?1:2);++J)
        {
            FHQAgentSnapshot A;A.AvatarKey=Keys[K];A.Id=FString::Printf(TEXT("%024d"),++N);
            A.DisplayName=FString::Printf(TEXT("Synthetic %d"),N);A.Phase=J==0?TEXT("working"):TEXT("idle");
            Agents.Add(A);
        }
    TArray<int32> Seats={11,10,9,8,7,6,5,4,3,2,1,1,-1,99};
    const auto R=FHQDeskRoster::SelectDeskRoster(Agents,true,Observed,Now,Models,Seats);
    TestEqual(TEXT("Standing reservation"),R.StandingReserved,9);
    TestEqual(TEXT("Remaining"),R.RemainingEligible,11);
    TestEqual(TEXT("Eleven occupied seats"),R.Entries.Num(),11);
    int32 Sophia=0;TSet<FString> Names;TSet<int32> UsedSeats;
    for(const auto& E:R.Entries)
    {
        if(E.bSophiaBase){++Sophia;TestTrue(TEXT("Sophia shared base only"),E.Model==EHQCharacterPilotModel::Elif);}
        Names.Add(E.DisplayName);UsedSeats.Add(E.SeatIndex);
    }
    TestEqual(TEXT("All three Sophia contacts"),Sophia,3);
    TestEqual(TEXT("Distinct synthetic people"),Names.Num(),11);
    TestEqual(TEXT("Distinct seats"),UsedSeats.Num(),11);
    const auto Stale=FHQDeskRoster::SelectDeskRoster(Agents,true,Observed,Now+FTimespan::FromSeconds(60),Models,Seats);
    TestFalse(TEXT("Stale source"),Stale.bConnected);TestEqual(TEXT("No stale entries"),Stale.Entries.Num(),0);
    const auto Missing=FHQDeskRoster::SelectDeskRoster(Agents,true,Observed,Now,{},Seats);
    TestEqual(TEXT("Unavailable models skipped"),Missing.MissingModel,11);TestEqual(TEXT("No fake model"),Missing.Entries.Num(),0);
    TestTrue(TEXT("Fresh working types"),AHQSeatedPreview::ShouldType(TEXT("working"),true,Observed,Now));
    TestFalse(TEXT("Live idle does not type"),AHQSeatedPreview::ShouldType(TEXT("idle"),true,Observed,Now));
    TestFalse(TEXT("Live waiting does not type"),AHQSeatedPreview::ShouldType(TEXT("waiting"),true,Observed,Now));
    TestFalse(TEXT("Stale working does not type"),AHQSeatedPreview::ShouldType(TEXT("working"),true,Observed,Now+FTimespan::FromSeconds(60)));
    TestFalse(TEXT("Offline working does not type"),AHQSeatedPreview::ShouldType(TEXT("working"),false,Observed,Now));
    return true;
}
#endif
