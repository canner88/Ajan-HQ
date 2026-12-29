#include "HQPilotAnimInstance.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQPilotAnimClockTest,"AjanHQ.Pilot.ExplicitBlendClock",EAutomationTestFlags::EditorContext|EAutomationTestFlags::ClientContext|EAutomationTestFlags::EngineFilter)
bool FHQPilotAnimClockTest::RunTest(const FString&)
{
 FHQPilotAnimClock Clock;Clock.Reset(1.5f);
 TestTrue(TEXT("Initial pure planted idle"),Clock.IsPureIdle());
 TestTrue(TEXT("Idle offset"),FMath::IsNearlyEqual(Clock.IdleTime,1.5f));
 TestTrue(TEXT("Actual distance drives phase, even during transition"),Clock.Advance(22.f,.14f,true));
 TestTrue(TEXT("Quarter stride"),FMath::IsNearlyEqual(Clock.WalkPhase,.25f));
 TestTrue(TEXT("Half transition"),Clock.IsTransition()&&FMath::IsNearlyEqual(Clock.WalkWeight(),.5f));
 Clock.Advance(44.f,.14f,true);
 TestTrue(TEXT("Walking pure at .28s"),Clock.IsPureWalk()&&FMath::IsNearlyEqual(Clock.WalkPhase,.5f));
 Clock.Advance(44.f,.14f,false);
 TestTrue(TEXT("Stationary transition phase unchanged"),Clock.IsTransition()&&FMath::IsNearlyEqual(Clock.WalkPhase,.5f));
 Clock.Advance(44.f,.14f,false);
 TestTrue(TEXT("Pure idle at .28s"),Clock.IsPureIdle());
 Clock.Advance(44.f,4.f,false);
 TestTrue(TEXT("Idle wraps by elapsed time, not movement"),FMath::IsNearlyEqual(Clock.IdleTime,2.06f,.001f));
 TestFalse(TEXT("Negative distance rejected"),Clock.Advance(-1.f,0.f,true));
 TestFalse(TEXT("Negative elapsed rejected"),Clock.Advance(0.f,-1.f,true));
 return true;
}
#endif
