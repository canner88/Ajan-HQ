#include "HQAgentMarkers.h"
#include "HQSnapshotBridge.h"
#include "HQOfficeScene.h"
#include "Engine/World.h"
#include "Components/TextRenderComponent.h"
#include "Components/SceneComponent.h"
AHQAgentMarkers::AHQAgentMarkers(){
 PrimaryActorTick.bCanEverTick=false;
 auto Root=CreateDefaultSubobject<USceneComponent>(TEXT("Root"));SetRootComponent(Root);
 for(int32 I=0;I<12;++I){
  UTextRenderComponent* Label=CreateDefaultSubobject<UTextRenderComponent>(*FString::Printf(TEXT("Profile_%02d"),I));
  Label->SetupAttachment(Root);Label->SetRelativeLocation(AHQOfficeScene::AgentSeatTransform(I).GetLocation()+FVector(0,0,120));Label->SetRelativeRotation(FRotator(0,180,0));Label->SetHorizontalAlignment(EHTA_Center);Label->SetWorldSize(15.f);Label->SetCollisionEnabled(ECollisionEnabled::NoCollision);Label->SetVisibility(false);Labels.Add(Label);
 }
}
void AHQAgentMarkers::Connect(AHQSnapshotBridge* InBridge){if(Bridge)Bridge->OnSnapshotChanged.RemoveDynamic(this,&AHQAgentMarkers::Refresh);Bridge=InBridge;if(Bridge)Bridge->OnSnapshotChanged.AddDynamic(this,&AHQAgentMarkers::Refresh);Refresh();}
void AHQAgentMarkers::NextPage(){if(!Bridge||!Bridge->bAgentsConnected)return;const int32 Count=FMath::Max(1,FMath::DivideAndRoundUp(Bridge->Agents.Num(),12));Page=(Page+1)%Count;Refresh();}
void AHQAgentMarkers::Refresh(){
 for(int32 I=0;I<Labels.Num();++I){
  auto Label=Labels[I];const int32 Index=Page*12+I;const bool Valid=Bridge&&Bridge->bAgentsConnected&&Bridge->Agents.IsValidIndex(Index);
  Label->SetVisibility(Valid);if(!Valid)continue;const auto& Row=Bridge->Agents[Index];
  const FString Phase=Row.Phase==TEXT("working")?TEXT("CALISIYOR"):Row.Phase==TEXT("waiting")?TEXT("BEKLIYOR"):Row.Phase==TEXT("idle")?TEXT("BOSTA"):TEXT("BILINMIYOR");
  Label->SetText(FText::FromString(Row.DisplayName+TEXT("\n")+Phase));Label->SetTextRenderColor(Row.Phase==TEXT("working")?FColor(102,220,155):Row.Phase==TEXT("waiting")?FColor(255,186,95):FColor(185,210,238));
 }
}
FString AHQAgentMarkers::PickVisibleProfile(const FVector& Eye,const FVector& Forward) const{
 if(!Bridge||!Bridge->bAgentsConnected||!GetWorld())return FString();
 float Best=.945f;FString Result;
 for(int32 I=0;I<Labels.Num();++I){
  const int32 Index=Page*12+I;if(!Labels[I]||!Bridge->Agents.IsValidIndex(Index))continue;
  const FVector Toward=Labels[I]->GetComponentLocation()-Eye;const double Distance=Toward.Size();
  if(Distance<1||Distance>450)continue;
  const float Facing=FVector::DotProduct(Toward.GetSafeNormal(),Forward.GetSafeNormal());
  if(Facing<=Best)continue;
  FHitResult Hit;FCollisionQueryParams Params(SCENE_QUERY_STAT(HQProfilePick),false,this);
  if(GetWorld()->LineTraceSingleByChannel(Hit,Eye,Eye+Toward,ECC_Visibility,Params)&&Hit.Distance+20.f<Distance)continue;
  Best=Facing;Result=Bridge->Agents[Index].Id;
 }
 return Result;
}
