#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQCharacterPilot.generated.h"

class UCapsuleComponent;
class USkeletalMeshComponent;
class UAnimSequence;
class UTextRenderComponent;
class UHQPilotAnimInstance;
 
UENUM(BlueprintType)
enum class EHQCharacterPilotModel : uint8
{
 Elif,
 Aisha,
 Daniel,
 Kenji,
 Andre,
 Arjun,
 Emma,
 Leo,
 Mei,
 Olivia
};

USTRUCT(BlueprintType)
struct FHQPilotDiagnostics
{
 GENERATED_BODY()
 UPROPERTY(BlueprintReadOnly) bool bReady=false;
 UPROPERTY(BlueprintReadOnly) FString ModelId;
 UPROPERTY(BlueprintReadOnly) bool bOriginalMotion=false;
 UPROPERTY(BlueprintReadOnly) bool bBlendedMotion=false;
 UPROPERTY(BlueprintReadOnly) int32 IdleSamples=0;
 UPROPERTY(BlueprintReadOnly) int32 TransitionSamples=0;
 UPROPERTY(BlueprintReadOnly) float MaxIdleAnkleDriftCm=0.f;
 UPROPERTY(BlueprintReadOnly) bool bRouteActive=false;
 UPROPERTY(BlueprintReadOnly) bool bGroundSupported=false;
 UPROPERTY(BlueprintReadOnly) float DistanceCm=0.f;
 UPROPERTY(BlueprintReadOnly) float Phase=0.f;
 UPROPERTY(BlueprintReadOnly) float SpeedCmPerSecond=0.f;
 UPROPERTY(BlueprintReadOnly) float MaxStraightPlantedDriftCm=0.f;
 UPROPERTY(BlueprintReadOnly) int32 PlantedSamples=0;
 UPROPERTY(BlueprintReadOnly) int32 BlockingHits=0;
 UPROPERTY(BlueprintReadOnly) int32 ReachedWaypoints=0;
 UPROPERTY(BlueprintReadOnly) int32 TurningFrames=0;
 UPROPERTY(BlueprintReadOnly) int32 GroundRejects=0;
 UPROPERTY(BlueprintReadOnly) float MinAnkleHeightCm=0.f;
 UPROPERTY(BlueprintReadOnly) float MinToeForwardDot=1.f;
 UPROPERTY(BlueprintReadOnly) int32 ToeDirectionSamples=0;
};

/** Visual pilot only. No provider tasks, dialogue, inferred work state or dispatch. */
UCLASS()
class AJANHQ_API AHQCharacterPilot : public AActor
{
 GENERATED_BODY()
 public:
 static constexpr float CapsuleHalfHeightCm=95.f;
 static constexpr float CapsuleRadiusCm=55.f;
 static constexpr float VisualSoleCompensationCm=1.6f; // FBX sole 1.8cm, tile top 0.2cm.
 static constexpr float WalkCycleCm=88.f;
 static constexpr float MaxWalkSpeed=88.f;
 AHQCharacterPilot();
 virtual void Tick(float DeltaSeconds) override;
 // Only during deferred spawning, before BeginPlay. No arbitrary object paths.
 UFUNCTION(BlueprintCallable,Category="HQ|Pilot") bool ConfigurePilot(EHQCharacterPilotModel InModel,bool bShowPilotLabel=false);
 UFUNCTION(BlueprintPure,Category="HQ|Pilot") EHQCharacterPilotModel GetPilotModel() const {return PilotModel;}
 void SetPresentedIdentity(const FString& Name,const FString& Phase,bool bLive);
 static bool ResolvePilotAssets(EHQCharacterPilotModel Model,FString& OutId,FString& OutMesh,FString& OutWalk);
 static FString PilotFallbackName(EHQCharacterPilotModel Model);
 static float PilotExpectedHeightCm(EHQCharacterPilotModel Model);
 UFUNCTION(BlueprintCallable,Category="HQ|Pilot") bool PlaceAtFloor(FVector FloorPoint,FRotator Yaw);
 UFUNCTION(BlueprintCallable,Category="HQ|Pilot") bool SetRoute(const TArray<FVector>& FloorWaypoints,bool bLoop=false);
 UFUNCTION(BlueprintCallable,Category="HQ|Pilot") void ClearRoute();
 UFUNCTION(BlueprintPure,Category="HQ|Pilot") FHQPilotDiagnostics GetPilotDiagnostics() const {return Diagnostics;}
 UFUNCTION(BlueprintPure,Category="HQ|Pilot") bool IsPilotReady() const {return Diagnostics.bReady;}
 static float PhaseForDistance(float DistanceCm);
 static bool IsStance(float Phase,int32 FootIndex);
 protected:
 virtual void BeginPlay() override;
 private:
 UPROPERTY(VisibleAnywhere) TObjectPtr<UCapsuleComponent> Capsule;
 UPROPERTY(VisibleAnywhere) TObjectPtr<USkeletalMeshComponent> Mesh;
 UPROPERTY(Transient) TObjectPtr<UAnimSequence> WalkClip;
 UPROPERTY(Transient) TObjectPtr<UAnimSequence> IdleClip;
 UPROPERTY(Transient) TObjectPtr<UHQPilotAnimInstance> BlendAnim;
 UPROPERTY(VisibleAnywhere) TObjectPtr<UTextRenderComponent> PilotLabel;
 UPROPERTY(VisibleAnywhere) EHQCharacterPilotModel PilotModel=EHQCharacterPilotModel::Elif;
 bool bShowLabel=false;
 TArray<FVector> Route;
 int32 Waypoint=0;
 bool bLoopRoute=false;
 float VelocityCm=0.f;
 float PauseRemaining=0.f;
 float FloorZ=0.f;
 float LengthSeconds=1.f;
 FName FootBoneNames[2];
 FName ToeBoneNames[2];
 FVector PlantAnchor[2]={FVector::ZeroVector,FVector::ZeroVector};
 bool bPlantValid[2]={false,false};
 FVector IdleAnchor[2]={FVector::ZeroVector,FVector::ZeroVector};
 bool bIdleAnchorValid[2]={false,false};
 FHQPilotDiagnostics Diagnostics;
 bool HasFloorSupport(const FVector& Point,float* OutFloorZ=nullptr,bool bLog=false) const;
 void EvaluatePose(bool bStraightMoving,float Elapsed=0.f,bool bTurning=false);
 void FaceLabelToCamera();
};



