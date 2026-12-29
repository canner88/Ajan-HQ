#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "HQExplorer.generated.h"
class UCameraComponent;
UCLASS()
class AJANHQ_API AHQExplorer : public ACharacter {
 GENERATED_BODY()
 public:
 AHQExplorer();
 virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
 private:
 UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;
 void Forward(float Value);
 void Right(float Value);
 void Turn(float Value);
 void Pitch(float Value);
 void Sprint();
 void Walk();
};