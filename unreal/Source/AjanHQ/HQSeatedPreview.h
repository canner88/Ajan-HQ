#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQCharacterPilot.h"
#include "HQSeatedPreview.generated.h"

class USceneComponent;
class USkeletalMeshComponent;
class UBoxComponent;
class UTextRenderComponent;
class UAnimSequence;

USTRUCT(BlueprintType)
struct AJANHQ_API FHQSeatedDiagnostics
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bReady=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bTypingVisual=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bLiveProfile=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bPairValidated=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bWardrobeApplied=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FString WardrobeVariant;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FString ObservedPhase=TEXT("unknown");
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") int32 ClipSwitches=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bPoseSampled=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bLooping=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") bool bTorsoCollision=false;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") int32 SeatIndex=-1;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") int32 BoneCount=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") int32 LoopsObserved=0;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") float ClipLengthSeconds=0.f;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") float ClipTimeSeconds=0.f;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") float MaxActorDriftCm=0.f;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector FloorOrigin=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector Hips=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector LeftAnkle=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector RightAnkle=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector LeftToe=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector RightToe=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector LeftHand=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector RightHand=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector LeftForearm=FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="HQ Seated Preview") FVector RightForearm=FVector::ZeroVector;
};

/** Local visual-only seated loop. No provider identity, work simulation status, network or dispatch. */
UCLASS()
class AJANHQ_API AHQSeatedPreview : public AActor
{
    GENERATED_BODY()
public:
    AHQSeatedPreview();
    UFUNCTION(BlueprintCallable, Category="HQ Seated Preview") bool ConfigureSeat(int32 InSeatIndex,bool bEnableTorsoCollision=false);
    UFUNCTION(BlueprintCallable, Category="HQ Seated Preview") bool ConfigureSeatForModel(int32 InSeatIndex, EHQCharacterPilotModel InModel,bool bTorsoCollision=false);
    UFUNCTION(BlueprintCallable, Category="HQ Seated Preview") void SetObservedPhase(const FString& Phase,bool bLive,FDateTime ObservedUtc,const FString& DisplayName);
    bool ApplyWardrobeVariant(int32 Ordinal);
    static bool ShouldType(const FString& Phase,bool bLive,FDateTime ObservedUtc,FDateTime NowUtc);
    UFUNCTION(BlueprintPure, Category="HQ Seated Preview") FHQSeatedDiagnostics GetSeatedDiagnostics() const {return Diagnostics;}
    static FVector SeatFloorOrigin(int32 Index);
    virtual void Tick(float DeltaSeconds) override;
protected:
    virtual void BeginPlay() override;
private:
    UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> SceneRoot;
    UPROPERTY(VisibleAnywhere) TObjectPtr<USkeletalMeshComponent> Mesh;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UBoxComponent> TorsoBox;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UTextRenderComponent> Label;
    UPROPERTY(Transient) TObjectPtr<UAnimSequence> Clip;
    UPROPERTY(Transient) TObjectPtr<UAnimSequence> TypingClip;
    UPROPERTY(Transient) TObjectPtr<UAnimSequence> IdleClip;
    EHQCharacterPilotModel Model=EHQCharacterPilotModel::Elif;
    bool bForcedDemo=true;
    int32 LastWardrobeOrdinal=-1;
    bool bLastLive=false;
    FString LastPhase=TEXT("unknown");
    FString LastName;
    FString LastCaption;
    FDateTime LastObserved;
    int32 SeatIndex=0;
    bool bEnableTorsoCollision=false;
    FHQSeatedDiagnostics Diagnostics;
    FName ContactBones[9];
    void FailClosed();
    void ApplyObservation(FDateTime NowUtc);
    void FaceLabelToCamera();
};
