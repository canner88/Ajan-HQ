#include "HQPilotAnimInstance.h"
#include "Animation/AnimInstanceProxy.h"
#include "Animation/AnimNodeBase.h"
#include "Animation/AnimationPoseData.h"
#include "Animation/AnimSequence.h"
#include "AnimationRuntime.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"

void FHQPilotAnimClock::Reset(float IdleOffset)
{
 WalkPhase=0.f;BlendPosition=0.f;
 IdleTime=FMath::IsFinite(IdleOffset)?FMath::Fmod(FMath::Max(0.f,IdleOffset),IdleSeconds):0.f;
}
bool FHQPilotAnimClock::Advance(float TotalSweptDistanceCm,float ElapsedSeconds,bool bActuallyMoving)
{
 if(!FMath::IsFinite(TotalSweptDistanceCm)||TotalSweptDistanceCm<0||!FMath::IsFinite(ElapsedSeconds)||ElapsedSeconds<0)return false;
 WalkPhase=FMath::Fmod(TotalSweptDistanceCm,CycleCm)/CycleCm;
 IdleTime=FMath::Fmod(IdleTime+FMath::Fmod(ElapsedSeconds,IdleSeconds),IdleSeconds);
 const float Delta=FMath::Min(ElapsedSeconds/BlendSeconds,1.f);
 BlendPosition=FMath::Clamp(BlendPosition+(bActuallyMoving?Delta:-Delta),0.f,1.f);
 return true;
}

namespace
{
 // The UObject keeps strong references. Parameters are copied only through
 // GetProxyOnGameThread, which synchronizes outstanding parallel evaluation.
 struct FHQPilotProxy final : FAnimInstanceProxy
 {
  explicit FHQPilotProxy(UAnimInstance* Instance):FAnimInstanceProxy(Instance){}
  UAnimSequence* WalkAsset=nullptr;
  UAnimSequence* IdleAsset=nullptr;
  float WalkTime=0.f,IdleTime=0.f,Weight=0.f;
  bool Evaluate(FPoseContext& Output) override
  {
   if(!WalkAsset||!IdleAsset)return false;
   FAnimationPoseData Data(Output);
   // Direct sequence extraction never increments playback internally and
   // never extracts root travel. No provider events or notifies are emitted.
   if(Weight<=0.f){IdleAsset->GetAnimationPose(Data,FAnimExtractContext(IdleTime,false,{},true));return true;}
   WalkAsset->GetAnimationPose(Data,FAnimExtractContext(WalkTime,false,{},true));
   if(Weight>=1.f)return true;
   FPoseContext IdlePose(Output);
   FAnimationPoseData IdleData(IdlePose);
   IdleAsset->GetAnimationPose(IdleData,FAnimExtractContext(IdleTime,false,{},true));
   FAnimationRuntime::BlendTwoPosesTogetherInPlace(Data,IdleData,Weight);
   return true;
  }
 };
}
FAnimInstanceProxy* UHQPilotAnimInstance::CreateAnimInstanceProxy(){return new FHQPilotProxy(this);}
void UHQPilotAnimInstance::DestroyAnimInstanceProxy(FAnimInstanceProxy* InProxy){delete static_cast<FHQPilotProxy*>(InProxy);}
bool UHQPilotAnimInstance::Configure(UAnimSequence* InWalk,UAnimSequence* InIdle,float IdleOffset)
{
 check(IsInGameThread());
 auto* Component=GetSkelMeshComponent();
 const USkeletalMesh* SkeletalMesh=Component?Component->GetSkeletalMeshAsset():nullptr;
 if(!SkeletalMesh||!InWalk||!InIdle||!SkeletalMesh->GetSkeleton()||SkeletalMesh->GetSkeleton()!=InWalk->GetSkeleton()||
    SkeletalMesh->GetSkeleton()!=InIdle->GetSkeleton()||InWalk->IsValidAdditive()||InIdle->IsValidAdditive()||
    !FMath::IsNearlyEqual(InWalk->GetPlayLength(),1.f,.025f)||!FMath::IsNearlyEqual(InIdle->GetPlayLength(),4.f,.045f))
   return false;
 // Synchronize before mutating references consumed by the worker.
 GetProxyOnGameThread<FHQPilotProxy>();
 Walk=InWalk;Idle=InIdle;Clock.Reset(IdleOffset);bConfigured=true;PublishFrame();return true;
}
bool UHQPilotAnimInstance::SetPilotFrame(float TotalSweptDistanceCm,float ElapsedSeconds,bool bActuallyMoving)
{
 check(IsInGameThread());
 if(!bConfigured||!Clock.Advance(TotalSweptDistanceCm,ElapsedSeconds,bActuallyMoving))return false;
 PublishFrame();return true;
}
void UHQPilotAnimInstance::PublishFrame()
{
 FHQPilotProxy& Proxy=GetProxyOnGameThread<FHQPilotProxy>();
 Proxy.WalkAsset=Walk.Get();Proxy.IdleAsset=Idle.Get();
 Proxy.WalkTime=Clock.WalkPhase*Walk->GetPlayLength();Proxy.IdleTime=Clock.IdleTime*Idle->GetPlayLength()/FHQPilotAnimClock::IdleSeconds;
 Proxy.Weight=Clock.WalkWeight();
}
