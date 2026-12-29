#pragma once
#include "CoreMinimal.h"
#include "HQCharacterPilot.h"
class USkeletalMeshComponent;
/** Component-local override only, from the fixed verified garment-only asset table. */
struct FHQWardrobeBindings {
 static bool Apply(USkeletalMeshComponent* Mesh,EHQCharacterPilotModel Model,int32 Ordinal,FString& OutVariant);
};
