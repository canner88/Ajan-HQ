using UnrealBuildTool;
public class AjanHQ : ModuleRules {
 public AjanHQ(ReadOnlyTargetRules Target) : base(Target) {
  PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
  PublicDependencyModuleNames.AddRange(new string[] {"Core","CoreUObject","Engine","InputCore","HTTP","Json","JsonUtilities"});
 }
}