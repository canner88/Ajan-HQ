#include "HQWardrobeBindings.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Materials/MaterialInterface.h"
namespace {
struct FEntry { EHQCharacterPilotModel Model;int32 Slot;const TCHAR* SlotName;const TCHAR* Source;const TCHAR* Instance;const TCHAR* Variant; };
static const FEntry Entries[]={
 {EHQCharacterPilotModel::Aisha,2,TEXT("f014_body"),TEXT("/Game/Characters/Diversity/AishaFormal/f014_body.f014_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_aisha_formal__midnight_navy.MI_Wardrobe_aisha_formal__midnight_navy"),TEXT("midnight_navy")},
 {EHQCharacterPilotModel::Andre,1,TEXT("m007_body"),TEXT("/Game/Characters/DiversityWave2/AndreCasual/m007_body.m007_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_andre_casual__muted_olive_denim.MI_Wardrobe_andre_casual__muted_olive_denim"),TEXT("muted_olive_denim")},
 {EHQCharacterPilotModel::Arjun,1,TEXT("m025_body"),TEXT("/Game/Characters/DiversityWave2/ArjunSmart/m025_body.m025_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_arjun_smart__soft_blue_shirt.MI_Wardrobe_arjun_smart__soft_blue_shirt"),TEXT("soft_blue_shirt")},
 {EHQCharacterPilotModel::Daniel,2,TEXT("m020_body"),TEXT("/Game/Characters/Diversity/DanielFormal/m020_body.m020_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_daniel_formal__blue_black_suit.MI_Wardrobe_daniel_formal__blue_black_suit"),TEXT("blue_black_suit")},
 {EHQCharacterPilotModel::Emma,2,TEXT("f001_body"),TEXT("/Game/Characters/DiversityWave2/EmmaCasual/f001_body.f001_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_emma_casual__sage_shirt.MI_Wardrobe_emma_casual__sage_shirt"),TEXT("sage_shirt")},
 {EHQCharacterPilotModel::Kenji,2,TEXT("m008_body"),TEXT("/Game/Characters/Diversity/KenjiFormal/m008_body.m008_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_kenji_formal__warm_graphite_suit.MI_Wardrobe_kenji_formal__warm_graphite_suit"),TEXT("warm_graphite_suit")},
 {EHQCharacterPilotModel::Leo,2,TEXT("m013_body"),TEXT("/Game/Characters/DiversityWave2/LeoSmart/m013_body.m013_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_leo_smart__olive_grey_jacket.MI_Wardrobe_leo_smart__olive_grey_jacket"),TEXT("olive_grey_jacket")},
 {EHQCharacterPilotModel::Mei,2,TEXT("f003_body"),TEXT("/Game/Characters/DiversityWave2/MeiCasual/f003_body.f003_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_mei_casual__dusty_teal_top.MI_Wardrobe_mei_casual__dusty_teal_top"),TEXT("dusty_teal_top")},
 {EHQCharacterPilotModel::Olivia,2,TEXT("f018_body"),TEXT("/Game/Characters/DiversityWave2/OliviaSmart/f018_body.f018_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_olivia_smart__muted_plum_blouse.MI_Wardrobe_olivia_smart__muted_plum_blouse"),TEXT("muted_plum_blouse")},
 {EHQCharacterPilotModel::Elif,2,TEXT("f020_body"),TEXT("/Game/Characters/ElifPilot/f020_body.f020_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_sophia_formal__slate_navy_suit.MI_Wardrobe_sophia_formal__slate_navy_suit"),TEXT("slate_navy_suit")},
 {EHQCharacterPilotModel::Elif,2,TEXT("f020_body"),TEXT("/Game/Characters/ElifPilot/f020_body.f020_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_sophia_formal__warm_charcoal_suit.MI_Wardrobe_sophia_formal__warm_charcoal_suit"),TEXT("warm_charcoal_suit")},
 {EHQCharacterPilotModel::Elif,2,TEXT("f020_body"),TEXT("/Game/Characters/ElifPilot/f020_body.f020_body"),TEXT("/Game/Characters/ExperimentalWardrobe/Instances/MI_Wardrobe_sophia_formal__deep_olive_suit.MI_Wardrobe_sophia_formal__deep_olive_suit"),TEXT("deep_olive_suit")},
};
}
bool FHQWardrobeBindings::Apply(USkeletalMeshComponent* Mesh,EHQCharacterPilotModel Model,int32 Ordinal,FString& OutVariant){
 OutVariant.Reset();if(!Mesh||Ordinal<0)return false;
 int32 Count=0;for(const auto& E:Entries)if(E.Model==Model)++Count;
 if(Count==0)return false;int32 Choice=Ordinal%Count;const FEntry* Entry=nullptr;
 for(const auto& E:Entries)if(E.Model==Model&&Choice--==0){Entry=&E;break;}
 if(!Entry)return false;
 const USkeletalMesh* Skeletal=Mesh->GetSkeletalMeshAsset();if(!Skeletal)return false;
 const auto& Materials=Skeletal->GetMaterials();
 if(!Materials.IsValidIndex(Entry->Slot)||Materials[Entry->Slot].MaterialSlotName!=FName(Entry->SlotName))return false;
 UMaterialInterface* Original=Materials[Entry->Slot].MaterialInterface.Get();
 if(!Original||Original->GetPathName()!=Entry->Source)return false;
 UMaterialInterface* Variant=LoadObject<UMaterialInterface>(nullptr,Entry->Instance);
 if(!Variant)return false;
 Mesh->SetMaterial(Entry->Slot,Variant);OutVariant=Entry->Variant;return true;
}
