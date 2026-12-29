#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HQOfficeScene.generated.h"

class UStaticMesh;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class UInstancedStaticMeshComponent;

/**
 * Metric, native office blockout. All dimensions are Unreal centimeters.
 * Procedural engine meshes are placeholders for the photorealistic asset pass.
 */
UCLASS()
class AJANHQ_API AHQOfficeScene : public AActor
{
    GENERATED_BODY()

public:
    AHQOfficeScene();

    /** Pawn capsule center at the entrance, facing into the office. */
    UFUNCTION(BlueprintPure, Category="HQ|Layout")
    static FTransform EntryTransform();

    /** Seat surface (not feet or skeletal root). Twelve seats, facing +X. */
    UFUNCTION(BlueprintPure, Category="HQ|Layout")
    static FTransform AgentSeatTransform(int32 Index);

    /** Desk-top center. Index is row*4+column, clamped to 0..11. */
    UFUNCTION(BlueprintPure, Category="HQ|Layout")
    static FTransform AgentDeskTransform(int32 Index);

    /** Floor point in the central aisle beside the corresponding workstation. */
    UFUNCTION(BlueprintPure, Category="HQ|Layout")
    static FTransform AgentApproachTransform(int32 Index);

    /** Temporarily hide overhead and exterior walls for the overview camera. Collision is unchanged. */
    UFUNCTION(BlueprintCallable, Category="HQ|Layout")
    void SetOverview(bool bEnabled);

protected:
    virtual void BeginPlay() override;

private:
    UPROPERTY(VisibleAnywhere)
    TObjectPtr<USceneComponent> SceneRoot;

    UPROPERTY(Transient)
    TObjectPtr<UStaticMesh> Cube;
    UPROPERTY(Transient)
    TObjectPtr<UStaticMesh> Cylinder;
    UPROPERTY(Transient)
    TObjectPtr<UStaticMesh> Sphere;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> BaseMaterial;
    UPROPERTY(Transient)
    TMap<FName, TObjectPtr<UMaterialInstanceDynamic>> Palette;
    UPROPERTY(Transient)
    TMap<FName, TObjectPtr<UMaterialInterface>> SurfaceMasters;
    TMap<FName, FVector2D> SurfaceRepeatCm;
    TMap<FName, FVector2D> SurfaceOffset;
    UPROPERTY(Transient)
    TMap<FName, TObjectPtr<UInstancedStaticMeshComponent>> Batches;

    UPROPERTY(Transient)
    TMap<FName, TObjectPtr<UStaticMesh>> FurnitureMeshes;
    TMap<FName, int32> FurnitureInstances;
    TMap<FName, int32> FurnitureFallbacks;
    int32 FurnitureProxyCount = 0;

    bool bOverview = false;

    enum class EPrimitive : uint8 { Box, Cyl, Ball };
    void BuildOffice();
    void BuildDesk(const FVector& Top);
    void BuildChair(const FVector& Seat, float Yaw = 0.f, bool bVisitor = false);
    void LoadFurniture();
    bool TryFurniture(FName Name, const FVector& Center, float Yaw = 0.f);
    void FurnitureProxy(const FVector& Center, const FVector& Size, float Yaw = 0.f);
    void LogFurniture() const;
    void BuildMeetingRoom();
    void BuildExecutiveRoom();
    void BuildLounge();
    void BuildTechnicalRoom();
    void BuildAnnexEntranceWall();
    void BuildAnnex();
    void BuildAnnexHallPartition(float Y, float X0, float X1, float DoorX);
    void BuildAnnexChair(const FVector& Seat, float Yaw);
    void BuildArchiveRoom();
    void BuildDesignStudio();
    void BuildTeaKitchen();
    void BuildFlexMeetingRoom();
    void BuildGlassPartition(float X, float Y0, float Y1, float DoorY, float DoorWidth);
    void Block(const FVector& Center, const FVector& Size, FName Finish,
               bool bCollision = true, float Yaw = 0.f);
    void Primitive(EPrimitive Shape, const FVector& Center, const FVector& Size,
                   FName Finish, bool bCollision = false,
                   const FRotator& Rotation = FRotator::ZeroRotator);
    void Color(FName Key, const FLinearColor& Tint);
    void InvisibleWall(const FVector& Center, const FVector& Size, float Yaw = 0.f);
    void CeilingLight(const FVector& Center, float Intensity, bool bKeyShadow = false);
    void BuildOfficeFill();
    void RoomSign(const FString& Text, const FVector& Center, float Yaw = 180.f);
    void Link(const FVector& A, const FVector& B, float Diameter, FName Finish);
    void BuildPlant(const FVector& Base);
    void BuildFactoryBackdrop();
    void Label(const FString& Text, const FVector& Center, float Yaw = 180.f);
};




