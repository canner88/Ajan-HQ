#if WITH_DEV_AUTOMATION_TESTS
#include "HQCharacterPilot.h"
#include "Misc/AutomationTest.h"
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQPilotPhaseTest,"AjanHQ.Pilot.DistancePhase",EAutomationTestFlags::EditorContext|EAutomationTestFlags::ClientContext|EAutomationTestFlags::EngineFilter)
bool FHQPilotPhaseTest::RunTest(const FString&)
{
 TestTrue(TEXT("88 cm completes one cycle"),FMath::IsNearlyZero(AHQCharacterPilot::PhaseForDistance(88.f)));
 TestTrue(TEXT("44 cm half cycle"),FMath::IsNearlyEqual(AHQCharacterPilot::PhaseForDistance(44.f),.5f));
 TestTrue(TEXT("negative travel clamped"),FMath::IsNearlyZero(AHQCharacterPilot::PhaseForDistance(-2.f)));
 TestTrue(TEXT("left stance"),AHQCharacterPilot::IsStance(.2f,0));
 TestFalse(TEXT("left swing"),AHQCharacterPilot::IsStance(.7f,0));
 TestTrue(TEXT("right alternating stance"),AHQCharacterPilot::IsStance(.7f,1));
 return true;
}
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHQPilotAssetAllowlistTest,"AjanHQ.Pilot.AssetAllowlist",EAutomationTestFlags::EditorContext|EAutomationTestFlags::ClientContext|EAutomationTestFlags::EngineFilter)
bool FHQPilotAssetAllowlistTest::RunTest(const FString&)
{
 struct FCase { EHQCharacterPilotModel Model; const TCHAR* Id; const TCHAR* Folder; const TCHAR* Mesh; const TCHAR* Walk; const TCHAR* Label; float Height; };
 const FCase Cases[]={
  {EHQCharacterPilotModel::Elif,TEXT("elif"),TEXT("/Game/Characters/ElifPilot"),TEXT("SK_ElifPilot"),TEXT("A_Elif_OriginalWalk_InPlace"),TEXT("Elif"),173.439f},
  {EHQCharacterPilotModel::Aisha,TEXT("aisha_formal"),TEXT("/Game/Characters/Diversity/AishaFormal"),TEXT("SK_AishaFormal"),TEXT("A_AishaFormal_OriginalWalk_InPlace"),TEXT("Aisha"),174.443f},
  {EHQCharacterPilotModel::Daniel,TEXT("daniel_formal"),TEXT("/Game/Characters/Diversity/DanielFormal"),TEXT("SK_DanielFormal"),TEXT("A_DanielFormal_OriginalWalk_InPlace"),TEXT("Daniel"),181.916f},
  {EHQCharacterPilotModel::Kenji,TEXT("kenji_formal"),TEXT("/Game/Characters/Diversity/KenjiFormal"),TEXT("SK_KenjiFormal"),TEXT("A_KenjiFormal_OriginalWalk_InPlace"),TEXT("Kenji"),182.328f},
  {EHQCharacterPilotModel::Andre,TEXT("andre_casual"),TEXT("/Game/Characters/DiversityWave2/AndreCasual"),TEXT("SK_AndreCasual"),TEXT("A_AndreCasual_OriginalWalk_InPlace"),TEXT("Andre"),180.685f},
  {EHQCharacterPilotModel::Arjun,TEXT("arjun_smart"),TEXT("/Game/Characters/DiversityWave2/ArjunSmart"),TEXT("SK_ArjunSmart"),TEXT("A_ArjunSmart_OriginalWalk_InPlace"),TEXT("Arjun"),181.022f},
  {EHQCharacterPilotModel::Emma,TEXT("emma_casual"),TEXT("/Game/Characters/DiversityWave2/EmmaCasual"),TEXT("SK_EmmaCasual"),TEXT("A_EmmaCasual_OriginalWalk_InPlace"),TEXT("Emma"),174.335f},
  {EHQCharacterPilotModel::Leo,TEXT("leo_smart"),TEXT("/Game/Characters/DiversityWave2/LeoSmart"),TEXT("SK_LeoSmart"),TEXT("A_LeoSmart_OriginalWalk_InPlace"),TEXT("Leo"),182.086f},
  {EHQCharacterPilotModel::Mei,TEXT("mei_casual"),TEXT("/Game/Characters/DiversityWave2/MeiCasual"),TEXT("SK_MeiCasual"),TEXT("A_MeiCasual_OriginalWalk_InPlace"),TEXT("Mei"),174.339f},
  {EHQCharacterPilotModel::Olivia,TEXT("olivia_smart"),TEXT("/Game/Characters/DiversityWave2/OliviaSmart"),TEXT("SK_OliviaSmart"),TEXT("A_OliviaSmart_OriginalWalk_InPlace"),TEXT("Olivia"),174.319f}
 };
 TSet<FString> Meshes,Walks,Labels,Ids,Idles;
 for(const FCase& C:Cases){
  FString Id,Mesh,Walk;
  TestTrue(TEXT("Allowlisted model"),AHQCharacterPilot::ResolvePilotAssets(C.Model,Id,Mesh,Walk));
  TestEqual(TEXT("Stable identity"),Id,FString(C.Id));
  TestEqual(TEXT("Exact mesh path"),Mesh,FString(C.Folder)+TEXT("/")+C.Mesh+TEXT(".")+C.Mesh);
  TestEqual(TEXT("Exact independently authored clip"),Walk,FString(C.Folder)+TEXT("/Motions/")+C.Walk+TEXT(".")+C.Walk);
  const FString Label=AHQCharacterPilot::PilotFallbackName(C.Model);
  TestEqual(TEXT("Exact fallback pilot name"),Label,FString(C.Label));
  TestTrue(TEXT("Exact imported height"),FMath::IsNearlyEqual(AHQCharacterPilot::PilotExpectedHeightCm(C.Model),C.Height,.001f));
  TestTrue(TEXT("Fits validated capsule height"),C.Height<AHQCharacterPilot::CapsuleHalfHeightCm*2.f-2.f);
  Meshes.Add(Mesh);Walks.Add(Walk);Labels.Add(Label);Ids.Add(Id);
  Idles.Add(Walk.Replace(TEXT("_OriginalWalk_InPlace"),TEXT("_OriginalStandingIdle")));
 }
 TestEqual(TEXT("Ten unique meshes"),Meshes.Num(),10);TestEqual(TEXT("Ten unique original walks"),Walks.Num(),10);TestEqual(TEXT("Ten unique original idles"),Idles.Num(),10);TestEqual(TEXT("Ten unique names"),Labels.Num(),10);TestEqual(TEXT("Ten unique IDs"),Ids.Num(),10);
 TestTrue(TEXT("Original enum ordinals stable"),static_cast<uint8>(EHQCharacterPilotModel::Elif)==0&&static_cast<uint8>(EHQCharacterPilotModel::Aisha)==1&&static_cast<uint8>(EHQCharacterPilotModel::Daniel)==2&&static_cast<uint8>(EHQCharacterPilotModel::Kenji)==3);
 FString Id=TEXT("old"),Mesh=Id,Walk=Id;
 TestFalse(TEXT("Invalid enum rejected"),AHQCharacterPilot::ResolvePilotAssets(static_cast<EHQCharacterPilotModel>(255),Id,Mesh,Walk));
 TestTrue(TEXT("Invalid enum clears all paths"),Id.IsEmpty()&&Mesh.IsEmpty()&&Walk.IsEmpty());
 TestTrue(TEXT("Invalid enum no name/height"),AHQCharacterPilot::PilotFallbackName(static_cast<EHQCharacterPilotModel>(255)).IsEmpty()&&AHQCharacterPilot::PilotExpectedHeightCm(static_cast<EHQCharacterPilotModel>(255))==0.f);
 return true;
}
#endif