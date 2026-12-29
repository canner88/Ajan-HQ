#pragma once
#include "CoreMinimal.h"
#include "Animation/AnimInstance.h"
#include "HQPilotAnimInstance.generated.h"

class UAnimSequence;

/** Independent explicit-clock state. No task status, root motion, or provider coupling. */
struct FHQPilotAnimClock
{
 static constexpr float CycleCm=88.f;
 static constexpr float BlendSeconds=.28f;
 static constexpr float IdleSeconds=4.f;
 float WalkPhase=0.f;
 float IdleTime=0.f;
 float BlendPosition=0.f;
 void Reset(float IdleOffset=0.f);
 bool Advance(float TotalSweptDistanceCm,float ElapsedSeconds,bool bActuallyMoving);
 float WalkWeight() const {return BlendPosition*BlendPosition*(3.f-2.f*BlendPosition);}
 bool IsPureWalk() const {return BlendPosition>=1.f;}
 bool IsPureIdle() const {return BlendPosition<=0.f;}
 bool IsTransition() const {return !IsPureWalk()&&!IsPureIdle();}
};

/** Optional native two-sequence evaluator, separate from the verified single-node pilot.
 * Only use after validating both clips and exact skeleton. Transition contacts are NOT
 * certified by the pure walk/idle measurements; caller must report and test separately.
 */
UCLASS(Transient)
class AJANHQ_API UHQPilotAnimInstance : public UAnimInstance
{
 GENERATED_BODY()
 public:
 bool Configure(UAnimSequence* InWalk,UAnimSequence* InIdle,float IdleOffset=0.f);
 bool SetPilotFrame(float TotalSweptDistanceCm,float ElapsedSeconds,bool bActuallyMoving);
 bool IsConfigured() const {return bConfigured;}
 const FHQPilotAnimClock& GetClock() const {return Clock;}
 protected:
 virtual FAnimInstanceProxy* CreateAnimInstanceProxy() override;
 virtual void DestroyAnimInstanceProxy(FAnimInstanceProxy* InProxy) override;
 private:
 UPROPERTY(Transient) TObjectPtr<UAnimSequence> Walk;
 UPROPERTY(Transient) TObjectPtr<UAnimSequence> Idle;
 FHQPilotAnimClock Clock;
 bool bConfigured=false;
 void PublishFrame();
};
