using UnrealBuildTool;
using System.Collections.Generic;
public class AjanHQEditorTarget : TargetRules {
 public AjanHQEditorTarget(TargetInfo Target) : base(Target) { Type = TargetType.Editor; DefaultBuildSettings = BuildSettingsVersion.V8; IncludeOrderVersion = EngineIncludeOrderVersion.Latest; ExtraModuleNames.Add("AjanHQ"); }
}