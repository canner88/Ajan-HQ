#include "HQExplorer.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
AHQExplorer::AHQExplorer(){
 GetCapsuleComponent()->InitCapsuleSize(34.f,88.f);
 bUseControllerRotationYaw=true; bUseControllerRotationPitch=false; bUseControllerRotationRoll=false;
 GetCharacterMovement()->bOrientRotationToMovement=false;
 GetCharacterMovement()->MaxWalkSpeed=330.f;
 GetCharacterMovement()->JumpZVelocity=350.f;
 Camera=CreateDefaultSubobject<UCameraComponent>(TEXT("EyeCamera"));
 Camera->SetupAttachment(GetCapsuleComponent());Camera->SetRelativeLocation(FVector(0,0,67));Camera->bUsePawnControlRotation=true; Camera->SetFieldOfView(84.f);
}
void AHQExplorer::SetupPlayerInputComponent(UInputComponent* Input){
 Super::SetupPlayerInputComponent(Input);
 Input->BindAxis("MoveForward",this,&AHQExplorer::Forward);Input->BindAxis("MoveRight",this,&AHQExplorer::Right);Input->BindAxis("Turn",this,&AHQExplorer::Turn);Input->BindAxis("LookUp",this,&AHQExplorer::Pitch);
 Input->BindAction("Sprint",IE_Pressed,this,&AHQExplorer::Sprint);Input->BindAction("Sprint",IE_Released,this,&AHQExplorer::Walk);
 Input->BindAction("Jump",IE_Pressed,this,&ACharacter::Jump);Input->BindAction("Jump",IE_Released,this,&ACharacter::StopJumping);
}
void AHQExplorer::Forward(float V){if(Controller&&V!=0){const FRotator Yaw(0,Controller->GetControlRotation().Yaw,0);AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::X),V);}}
void AHQExplorer::Right(float V){if(Controller&&V!=0){const FRotator Yaw(0,Controller->GetControlRotation().Yaw,0);AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y),V);}}
void AHQExplorer::Turn(float V){AddControllerYawInput(V);}
void AHQExplorer::Pitch(float V){AddControllerPitchInput(V);}
void AHQExplorer::Sprint(){GetCharacterMovement()->MaxWalkSpeed=500.f;}
void AHQExplorer::Walk(){GetCharacterMovement()->MaxWalkSpeed=330.f;}