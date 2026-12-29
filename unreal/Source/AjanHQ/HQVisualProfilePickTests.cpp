#include "HQPilotIdentityPresenter.h"
#include "HQDeskPopulation.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQVisualProfilePickTest,"AjanHQ.Snapshot.VisualProfilePick",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::EngineFilter)
bool FHQVisualProfilePickTest::RunTest(const FString& Parameters)
{
    auto Agent=[](const TCHAR* Id,const TCHAR* Name,const TCHAR* Key){FHQAgentSnapshot A;A.Id=Id;A.DisplayName=Name;A.AvatarKey=Key;return A;};
    const FString First=TEXT("aaaaaaaaaaaaaaaaaaaaaaaa"),Second=TEXT("bbbbbbbbbbbbbbbbbbbbbbbb"),
        Third=TEXT("cccccccccccccccccccccccc"),Fourth=TEXT("dddddddddddddddddddddddd");
    TArray<FHQAgentSnapshot> Agents={
        Agent(*Second,TEXT("Same Alias"),TEXT("aisha_formal")),
        Agent(*First,TEXT("Standing"),TEXT("aisha_formal")),
        Agent(*Third,TEXT("Same Alias"),TEXT("aisha_formal")),
        Agent(*Fourth,TEXT("Sophia Alias"),TEXT("sophia_formal"))};
    TestEqual(TEXT("Standing reserved exact ID"),AHQPilotIdentityPresenter::ResolveStandingProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Standing")),First);
    TestTrue(TEXT("Stale displayed identity rejected"),AHQPilotIdentityPresenter::ResolveStandingProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Same Alias")).IsEmpty());
    TestTrue(TEXT("Elif visual never resolves standing"),AHQPilotIdentityPresenter::ResolveStandingProfileId(Agents,EHQCharacterPilotModel::Elif,TEXT("Sophia Alias")).IsEmpty());
    TestTrue(TEXT("Duplicate remaining alias rejected"),AHQDeskPopulation::ResolveDeskProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Same Alias")).IsEmpty());
    TestTrue(TEXT("Standing reserved excluded from desk"),AHQDeskPopulation::ResolveDeskProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Standing")).IsEmpty());
    TestEqual(TEXT("Sophia base exact desk profile"),AHQDeskPopulation::ResolveDeskProfileId(Agents,EHQCharacterPilotModel::Elif,TEXT("Sophia Alias")),Fourth);
    Agents.RemoveAt(2);
    TestEqual(TEXT("Unique actual desk alias"),AHQDeskPopulation::ResolveDeskProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Same Alias")),Second);
    const FHQAgentSnapshot Duplicate=Agents[0];Agents.Add(Duplicate);
    TestTrue(TEXT("Duplicate profile ID rejected"),AHQDeskPopulation::ResolveDeskProfileId(Agents,EHQCharacterPilotModel::Aisha,TEXT("Same Alias")).IsEmpty());
    return true;
}
#endif
