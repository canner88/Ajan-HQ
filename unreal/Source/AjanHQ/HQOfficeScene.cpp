#include "HQOfficeScene.h"

#include "Components/BoxComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"

namespace
{
    constexpr float FloorZ = 0.f;
    constexpr float CeilingZ = 320.f;
    constexpr float XMin = -1450.f, XMax = 2200.f;
    constexpr float YMin = -680.f, YMax = 680.f;
    constexpr float DeskY[] = {-435.f, -155.f, 155.f, 435.f};
    constexpr float SeatHeight = 48.f;
}

AHQOfficeScene::AHQOfficeScene()
{
    PrimaryActorTick.bCanEverTick = false;
    SceneRoot = CreateDefaultSubobject<USceneComponent>(TEXT("OfficeRoot"));
    SetRootComponent(SceneRoot);
    SceneRoot->SetMobility(EComponentMobility::Static);
}

FTransform AHQOfficeScene::EntryTransform()
{
    return FTransform(FRotator::ZeroRotator, FVector(-1350.f, 0.f, 88.f));
}

FTransform AHQOfficeScene::AgentDeskTransform(int32 Index)
{
    const int32 I = FMath::Clamp(Index, 0, 11);
    return FTransform(FRotator::ZeroRotator, FVector((I / 4) * 440.f, DeskY[I % 4], 76.f));
}

FTransform AHQOfficeScene::AgentSeatTransform(int32 Index)
{
    FVector P = AgentDeskTransform(Index).GetLocation();
    P.X -= 91.f;
    P.Z = SeatHeight;
    return FTransform(FRotator::ZeroRotator, P);
}

FTransform AHQOfficeScene::AgentApproachTransform(int32 Index)
{
    FVector P = AgentSeatTransform(Index).GetLocation();
    // Approach each desk along its left/right open aisle, without walking
    // through the chair or its pedestal.
    P.Y += P.Y < 0.f ? 78.f : -78.f;
    P.Z = FloorZ;
    return FTransform(FRotator::ZeroRotator, P);
}

void AHQOfficeScene::BeginPlay()
{
    Super::BeginPlay();
    Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
    Cylinder = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    Sphere = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    BaseMaterial = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    if (!Cube || !BaseMaterial)
    {
        UE_LOG(LogTemp, Error, TEXT("Ajan HQ cannot load built-in basic shape resources."));
        return;
    }
    // Low-contrast natural variation, rather than a checkerboard.
    Color(TEXT("Tile1"), FLinearColor(.32f,.34f,.35f));
    Color(TEXT("Tile2"), FLinearColor(.332f,.350f,.36f));
    Color(TEXT("Tile3"), FLinearColor(.346f,.361f,.37f));
    Color(TEXT("Tile4"), FLinearColor(.319f,.337f,.348f));
    Color(TEXT("Seam"), FLinearColor(.08f,.095f,.10f));
    Color(TEXT("Concrete"), FLinearColor(.19f,.205f,.21f));
    Color(TEXT("Wood"), FLinearColor(.52f,.255f,.105f));
    Color(TEXT("WoodDark"), FLinearColor(.24f,.105f,.047f));
    Color(TEXT("Frame"), FLinearColor(.025f,.033f,.039f));
    Color(TEXT("Ceiling"), FLinearColor(.018f,.021f,.026f));
    Color(TEXT("Metal"), FLinearColor(.35f,.40f,.43f));
    Color(TEXT("Textile"), FLinearColor(.095f,.112f,.123f));
    Color(TEXT("FabricLight"), FLinearColor(.45f,.475f,.47f));
    Color(TEXT("Screen"), FLinearColor(.015f,.027f,.04f));
    Color(TEXT("ScreenBlue"), FLinearColor(.065f,.20f,.32f));
    Color(TEXT("ScreenGreen"), FLinearColor(.12f,.45f,.27f));
    Color(TEXT("Paper"), FLinearColor(.8f,.78f,.72f));
    Color(TEXT("Light"), FLinearColor(.95f,.91f,.80f));
    Color(TEXT("Plant"), FLinearColor(.085f,.29f,.105f));
    Color(TEXT("WoodEdge"), FLinearColor(.31f,.137f,.055f));
    Color(TEXT("WoodGrain"), FLinearColor(.48f,.225f,.087f));
    Color(TEXT("ChairTrim"), FLinearColor(.052f,.061f,.066f));
    Color(TEXT("ChairMesh"), FLinearColor(.065f,.077f,.081f));
    Color(TEXT("Pad"), FLinearColor(.048f,.057f,.061f));
    Color(TEXT("Ceramic"), FLinearColor(.65f,.68f,.66f));
    Color(TEXT("PlantLight"), FLinearColor(.14f,.37f,.13f));
    Color(TEXT("Sign"), FLinearColor(.025f,.045f,.056f));
    Color(TEXT("GlazingMark"), FLinearColor(.35f,.43f,.45f));
    Color(TEXT("Acoustic"), FLinearColor(.115f,.14f,.145f));
    Color(TEXT("OverviewExteriorFloor"), FLinearColor(.20f,.245f,.26f));
    Color(TEXT("OverviewExteriorWall"), FLinearColor(.22f,.29f,.32f));
    Color(TEXT("OverviewExteriorBeam"), FLinearColor(.17f,.19f,.21f));
    Color(TEXT("OverviewExteriorBand"), FLinearColor(.65f,.48f,.11f));
    Color(TEXT("OverviewStone2"), FLinearColor(.181f,.195f,.20f));
    Color(TEXT("OverviewStone3"), FLinearColor(.198f,.21f,.215f));
    Color(TEXT("OverviewRoof"), FLinearColor(.018f,.021f,.026f));
    Color(TEXT("OverviewGrid"), FLinearColor(.025f,.033f,.039f));
    Color(TEXT("OverviewLamp"), FLinearColor(.95f,.91f,.80f));
    Color(TEXT("OverviewWall"), FLinearColor(.19f,.205f,.21f));
    Color(TEXT("OverviewWallFrame"), FLinearColor(.025f,.033f,.039f));
    LoadFurniture();
    BuildOffice();
    LogFurniture();
    UE_LOG(LogTemp,Display,TEXT("AHQ_SURFACE masters=%d primitiveBatches=%d"),SurfaceMasters.Num(),Batches.Num());
    SetOverview(bOverview);
}

void AHQOfficeScene::SetOverview(bool bEnabled)
{
    bOverview = bEnabled;
    for (const auto& Pair : Batches)
        if (Pair.Key.ToString().Contains(TEXT("Overview")) && Pair.Value)
            Pair.Value->SetVisibility(!bEnabled, true);
}

void AHQOfficeScene::Color(FName Key, const FLinearColor& Tint)
{
    UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(BaseMaterial.Get(), this);
    if (M)
    {
        M->SetVectorParameterValue(TEXT("Color"), Tint);
        Palette.Add(Key, M);
        if (FParse::Param(FCommandLine::Get(), TEXT("HQNoSurfaceLab"))) return;
        FString Kind;
        FVector2D Repeat(1.f,1.f), Offset(0.f,0.f);
        const FName TileKeys[]={TEXT("Tile1"),TEXT("Tile2"),TEXT("Tile3"),TEXT("Tile4")};
        const FVector2D TileOffsets[]={{0.f,0.f},{.37f,.13f},{.73f,.49f},{.19f,.81f}};
        for (int32 I=0;I<4;++I)
            if(Key==TileKeys[I]){Kind=TEXT("Porcelain");Repeat=FVector2D(90.f,90.f);Offset=TileOffsets[I];break;}
        if(Key==TEXT("Concrete")||Key==TEXT("OverviewStone2")||Key==TEXT("OverviewStone3")||Key==TEXT("OverviewWall"))
            {Kind=TEXT("Concrete");Repeat=FVector2D(120.f,120.f);}
        else if(Key==TEXT("Wood")){Kind=TEXT("Oak");Repeat=FVector2D(75.f,150.f);}
        else if(Key==TEXT("WoodDark")){Kind=TEXT("Walnut");Repeat=FVector2D(75.f,150.f);}
        if(!Kind.IsEmpty())
        {
            const FString AssetName=TEXT("M_HQ_Surface_")+Kind;
            const FString AssetPath=FString::Printf(TEXT("/Game/Office/SurfaceLab/Materials/%s.%s"),*AssetName,*AssetName);
            if(UMaterialInterface* Master=LoadObject<UMaterialInterface>(nullptr,*AssetPath))
            {
                SurfaceMasters.Add(Key,Master);
                SurfaceRepeatCm.Add(Key,Repeat);
                SurfaceOffset.Add(Key,Offset);
            }
            else UE_LOG(LogTemp,Warning,TEXT("AHQ_SURFACE_FALLBACK finish=%s"),*Key.ToString());
        }
    }
}

void AHQOfficeScene::Primitive(EPrimitive Shape, const FVector& Center, const FVector& Size,
                               FName Finish, bool bCollision, const FRotator& Rotation)
{
    UStaticMesh* Mesh = Shape == EPrimitive::Box ? Cube.Get()
                        : Shape == EPrimitive::Cyl ? Cylinder.Get() : Sphere.Get();
    if (!Mesh) Mesh = Cube.Get();
    UMaterialInterface* Surface=(Shape==EPrimitive::Box)?SurfaceMasters.FindRef(Finish).Get():nullptr;
    int32 RepeatU10=0, RepeatV10=0;
    if(Surface)
    {
        const FVector2D TileCm=SurfaceRepeatCm.FindRef(Finish);
        const float U=(Size.X<=Size.Y&&Size.X<=Size.Z)?Size.Y:Size.X;
        const float V=(Size.Z<=Size.X&&Size.Z<=Size.Y)?Size.Y:Size.Z;
        RepeatU10=FMath::Clamp(FMath::RoundToInt(U/TileCm.X*10.f),1,500);
        RepeatV10=FMath::Clamp(FMath::RoundToInt(V/TileCm.Y*10.f),1,500);
    }
    const FName Key(*FString::Printf(TEXT("%d_%s_%d_uv%d_%d"),
        int32(Shape),*Finish.ToString(),int32(bCollision),RepeatU10,RepeatV10));
    UInstancedStaticMeshComponent* Component = Batches.FindRef(Key).Get();
    if (!Component)
    {
        Component = NewObject<UInstancedStaticMeshComponent>(this);
        AddInstanceComponent(Component);
        Component->SetupAttachment(SceneRoot);
        Component->SetMobility(EComponentMobility::Static);
        Component->SetStaticMesh(Mesh);
        // Only structural objects and furniture receive blocking collision.
        Component->SetCollisionProfileName(bCollision ? TEXT("BlockAll") : TEXT("NoCollision"));
        Component->SetGenerateOverlapEvents(false);
        Component->SetCanEverAffectNavigation(bCollision);
        if(Surface)
        {
            UMaterialInstanceDynamic* MID=UMaterialInstanceDynamic::Create(Surface,this);
            if(MID)
            {
                const FVector2D Offset=SurfaceOffset.FindRef(Finish);
                MID->SetScalarParameterValue(TEXT("RepeatU"),RepeatU10/10.f);
                MID->SetScalarParameterValue(TEXT("RepeatV"),RepeatV10/10.f);
                MID->SetScalarParameterValue(TEXT("OffsetU"),Offset.X);
                MID->SetScalarParameterValue(TEXT("OffsetV"),Offset.Y);
                Component->SetMaterial(0,MID);
            }
            else if(UMaterialInstanceDynamic* Fallback=Palette.FindRef(Finish).Get())Component->SetMaterial(0,Fallback);
        }
        else if(UMaterialInstanceDynamic* Fallback=Palette.FindRef(Finish).Get())
            Component->SetMaterial(0,Fallback);
        Component->RegisterComponent();
        Batches.Add(Key, Component);
    }
    Component->AddInstance(FTransform(Rotation, Center, Size / 100.f));
}

void AHQOfficeScene::Block(const FVector& Center, const FVector& Size, FName Finish, bool bCollision, float Yaw)
{
    Primitive(EPrimitive::Box, Center, Size, Finish, bCollision, FRotator(0.f,Yaw,0.f));
}

void AHQOfficeScene::InvisibleWall(const FVector& Center, const FVector& Size, float Yaw)
{
    UBoxComponent* Wall = NewObject<UBoxComponent>(this);
    AddInstanceComponent(Wall);
    Wall->SetupAttachment(SceneRoot);
    Wall->SetRelativeLocationAndRotation(Center,FRotator(0.f,Yaw,0.f));
    Wall->SetBoxExtent(Size * .5f);
    Wall->SetCollisionProfileName(TEXT("BlockAll"));
    Wall->SetGenerateOverlapEvents(false);
    Wall->SetMobility(EComponentMobility::Static);
    Wall->RegisterComponent();
}

void AHQOfficeScene::CeilingLight(const FVector& Center, float Intensity, bool bKeyShadow)
{
    Block(Center + FVector(0,0,14), FVector(95,38,5), TEXT("OverviewLamp"), false);
    UPointLightComponent* Light = NewObject<UPointLightComponent>(this);
    AddInstanceComponent(Light);
    Light->SetupAttachment(SceneRoot);
    Light->SetRelativeLocation(Center);
    Light->SetMobility(EComponentMobility::Movable);
    Light->SetIntensity(Intensity);
    Light->SetLightColor(FLinearColor(1.f,.96f,.90f));
    // Ceiling fixtures cover the working plane, not just pools near the wall.
    Light->SetAttenuationRadius(bKeyShadow ? 650.f : 850.f);
    // Two selected lights restore furniture contact shadows while the rest
    // remain cheap fills. D3D11 baseline intentionally avoids GI/RTX features.
    Light->SetCastShadows(bKeyShadow);
    Light->RegisterComponent();
}

void AHQOfficeScene::BuildOfficeFill()
{
    // The low-cost D3D11 baseline has no Lumen/baked GI. Carefully balanced,
    // shadowless broad directional fills approximate the diffuse light from
    // the factory-side glazing and pale floor/wall bounce, so figures and
    // furniture between fixtures do not become black silhouettes. These
    // proxies intentionally do not act as true direct sunlight or cast
    // through-wall shadows. The two existing key fixtures retain contact shadows.
    const auto AddFill=[this](const FRotator& Rotation,float Lux,const FLinearColor& Tint)
    {
        UDirectionalLightComponent* Light=NewObject<UDirectionalLightComponent>(this);
        AddInstanceComponent(Light);
        Light->SetupAttachment(SceneRoot);
        Light->SetRelativeRotation(Rotation);
        Light->SetMobility(EComponentMobility::Movable);
        Light->SetIntensity(Lux);
        Light->SetLightColor(Tint);
        Light->SetCastShadows(false);
        Light->RegisterComponent();
    };
    AddFill(FRotator(-32.f,-90.f,0.f),5.5f,FLinearColor(.88f,.94f,1.f)); // window-side neutral daylight
    AddFill(FRotator(-15.f,0.f,0.f),2.6f,FLinearColor(1.f,.97f,.92f));   // vestibule bounce
    AddFill(FRotator(-15.f,180.f,0.f),1.8f,FLinearColor(.95f,.97f,1.f)); // opposite wall bounce
}

void AHQOfficeScene::Label(const FString& Text, const FVector& Center, float Yaw)
{
    UTextRenderComponent* T = NewObject<UTextRenderComponent>(this);
    AddInstanceComponent(T);
    T->SetupAttachment(SceneRoot);
    T->SetRelativeLocationAndRotation(Center, FRotator(0,Yaw,0));
    T->SetText(FText::FromString(Text));
    T->SetTextRenderColor(FColor(220,228,230));
    T->SetWorldSize(16.f);
    T->SetHorizontalAlignment(EHTA_Center);
    T->SetVerticalAlignment(EVRTA_TextCenter);
    T->SetMobility(EComponentMobility::Static);
    T->RegisterComponent();
}

void AHQOfficeScene::RoomSign(const FString& Text, const FVector& Center, float Yaw)
{
    const FVector Normal = FRotator(0,Yaw,0).Vector();
    Block(Center, FVector(3,135,31), TEXT("Sign"),false,Yaw);
    Label(Text, Center + Normal * 2.f, Yaw);
}

void AHQOfficeScene::Link(const FVector& A, const FVector& B, float Diameter, FName Finish)
{
    const FVector Delta=B-A;
    if(Delta.SizeSquared()<.001f) return;
    Primitive(EPrimitive::Cyl,(A+B)*.5f,FVector(Diameter,Diameter,Delta.Size()),
              Finish,false,FQuat::FindBetweenNormals(FVector::UpVector,Delta.GetSafeNormal()).Rotator());
}

void AHQOfficeScene::BuildPlant(const FVector& Base)
{
    Primitive(EPrimitive::Cyl,Base+FVector(0,0,25),FVector(39,39,50),TEXT("Frame"),true);
    Primitive(EPrimitive::Cyl,Base+FVector(0,0,47),FVector(41,41,6),TEXT("ChairTrim"));
    Primitive(EPrimitive::Cyl,Base+FVector(0,0,51),FVector(35,35,2),TEXT("WoodDark"));
    for(int32 Stem=0;Stem<6;++Stem)
    {
        const float A=Stem*60.f;
        const FVector Forward=FRotator(0,A,0).Vector(), Side=FRotator(0,A+90,0).Vector();
        const FVector Start=Base+FVector(0,0,50), Bend=Base+Forward*13+FVector(0,0,112+Stem%3*9);
        const FVector End=Base+Forward*(42+Stem%2*11)+FVector(0,0,142+Stem%3*8);
        Link(Start,Bend,1.8f,TEXT("WoodDark")); Link(Bend,End,1.2f,TEXT("Plant"));
        for(int32 Leaf=0;Leaf<5;++Leaf)
        {
            const float T=.2f+Leaf*.17f;
            const FVector Node=FMath::Lerp(Bend,End,T);
            const float LeafLength=28.f-Leaf*2.5f;
            for(float Sign : {-1.f,1.f})
            {
                const FVector Tip=Node+Forward*10+Side*Sign*LeafLength*.48f+FVector(0,0,-4);
                const FVector Direction=Tip-Node;
                Primitive(EPrimitive::Ball, (Node+Tip)*.5f, FVector(LeafLength,7,2.4f),
                    (Leaf+Stem)%2 ? TEXT("Plant"):TEXT("PlantLight"),false,Direction.Rotation());
            }
        }
    }
}

void AHQOfficeScene::BuildFactoryBackdrop()
{
    // Non-colliding vista visible beyond glass only in walk-through mode. The
    // user's reference faces a manufacturing hall; simple local silhouettes
    // give the window real spatial depth without a downloaded environment.
    const float Mid=(XMin+XMax)*.5f, Width=XMax-XMin;
    Block(FVector(Mid,1040,-8),FVector(Width,720,16),TEXT("OverviewExteriorFloor"),false);
    Block(FVector(Mid,1390,185),FVector(Width,15,370),TEXT("OverviewExteriorWall"),false);
    for(float X=XMin+150;X<XMax;X+=460)
    {
        Block(FVector(X,1280,180),FVector(50,50,360),TEXT("OverviewExteriorBeam"),false);
        Block(FVector(X,1280,85),FVector(54,54,16),TEXT("OverviewExteriorBand"),false);
        Block(FVector(X,1115,343),FVector(42,550,30),TEXT("OverviewExteriorBeam"),false);
    }
    Block(FVector(Mid,1120,355),FVector(Width,38,30),TEXT("OverviewExteriorBeam"),false);
}

void AHQOfficeScene::BuildGlassPartition(float X, float Y0, float Y1, float DoorY, float DoorWidth)
{
    // Anthracite mullions with open transparent-looking panes. Separate invisible
    // blocking volumes represent glazing until the real PBR glass asset pass.
    auto Span = [this,X](float A,float B)
    {
        const float L = B-A;
        if (L <= 1.f) return;
        const float Y = (A+B)*.5f;
        Block(FVector(X,Y,40), FVector(12,L,80), TEXT("Frame"));
        Block(FVector(X,Y,82), FVector(14,L,5), TEXT("Metal"));
        Block(FVector(X,Y,CeilingZ-6), FVector(14,L,10), TEXT("Frame"));
        const int32 Panes = FMath::Max(1,FMath::CeilToInt(L/135.f));
        for(int32 I=0; I<=Panes; ++I)
            Block(FVector(X,A+L*I/Panes,195), FVector(12,5,230), TEXT("Frame"));
        // Thin privacy/safety stripe at eye level; glazing remains physically
        // blocked by the invisible volume while open panes await shader pass.
        Block(FVector(X,Y,145),FVector(1,L,2),TEXT("GlazingMark"),false);
        Block(FVector(X,Y,150),FVector(1,L,.8f),TEXT("GlazingMark"),false);
        InvisibleWall(FVector(X,Y,195), FVector(8,L,230));
    };
    const float DoorA = FMath::Clamp(DoorY-DoorWidth*.5f,Y0,Y1);
    const float DoorB = FMath::Clamp(DoorY+DoorWidth*.5f,Y0,Y1);
    Span(Y0,DoorA);
    Span(DoorB,Y1);
    if (DoorB > DoorA)
    {
        Block(FVector(X,DoorA,160), FVector(14,7,320), TEXT("Frame"));
        Block(FVector(X,DoorB,160), FVector(14,7,320), TEXT("Frame"));
        Block(FVector(X,(DoorA+DoorB)*.5f,270), FVector(14,DoorB-DoorA,100), TEXT("Frame"));
    }
}

void AHQOfficeScene::LoadFurniture()
{
    // Runtime safeguards repeat the measured UE cm footprint/origin checks.
    // Missing or incorrectly oriented/scaled packages never replace the
    // known-good procedural objects or their collision.
    struct FContract { const TCHAR* Name; FVector Min; FVector Max; int32 Slots; };
    const FContract Contracts[]={
        {TEXT("SM_HQ_ErgoChair"),FVector(-34.1f,-30.7f,-48.f),FVector(31.4f,30.7f,61.6f),6},
        {TEXT("SM_HQ_ChairArms"),FVector(-13.7f,-30.3f,-5.9f),FVector(13.5f,30.3f,21.2f),2},
        {TEXT("SM_HQ_Desk"),FVector(-43.f,-75.f,-76.f),FVector(43.f,75.f,0.f),4},
        {TEXT("SM_HQ_Cabinet"),FVector(-34.3f,-16.8f,0.f),FVector(30.5f,16.8f,57.2f),4},
        {TEXT("SM_HQ_Monitor"),FVector(-11.25f,-29.5f,0.f),FVector(11.25f,29.5f,45.6f),6}
    };
    for(const FContract& Row : Contracts)
    {
        const FString Name(Row.Name);
        const FString Path=FString::Printf(TEXT("/Game/Office/FurnitureV1/%s.%s"),*Name,*Name);
        UStaticMesh* Mesh=LoadObject<UStaticMesh>(nullptr,*Path);
        if(!Mesh)
        {
            UE_LOG(LogTemp,Warning,TEXT("AHQ_FURNITURE_MISSING name=%s primitive fallback"),*Name);
            continue;
        }
        const FBox Bounds=Mesh->GetBoundingBox();
        const bool bFit=Bounds.Min.Equals(Row.Min,.35f)&&Bounds.Max.Equals(Row.Max,.35f);
        const bool bSlots=Mesh->GetStaticMaterials().Num()==Row.Slots;
        if(!bFit||!bSlots)
        {
            UE_LOG(LogTemp,Warning,TEXT("AHQ_FURNITURE_REJECT name=%s actualMin=%s actualMax=%s materials=%d primitive fallback"),
                *Name,*Bounds.Min.ToString(),*Bounds.Max.ToString(),Mesh->GetStaticMaterials().Num());
            continue;
        }
        FurnitureMeshes.Add(FName(*Name),Mesh);
    }
}

bool AHQOfficeScene::TryFurniture(FName Name, const FVector& Center, float Yaw)
{
    UStaticMesh* Mesh=FurnitureMeshes.FindRef(Name).Get();
    if(!Mesh)
    {
        ++FurnitureFallbacks.FindOrAdd(Name);
        return false;
    }
    const FName Key(*FString::Printf(TEXT("Furniture_%s"),*Name.ToString()));
    UInstancedStaticMeshComponent* Component=Batches.FindRef(Key).Get();
    if(!Component)
    {
        Component=NewObject<UInstancedStaticMeshComponent>(this);
        AddInstanceComponent(Component);
        Component->SetupAttachment(SceneRoot);
        Component->SetMobility(EComponentMobility::Static);
        Component->SetStaticMesh(Mesh);
        // Static model batches use imported material slots; collision remains
        // exact, cheap legacy proxies (not detailed per-triangle collision).
        Component->SetCollisionProfileName(TEXT("NoCollision"));
        Component->SetGenerateOverlapEvents(false);
        Component->SetCanEverAffectNavigation(false);
        Component->RegisterComponent();
        Batches.Add(Key,Component);
    }
    if(Component->AddInstance(FTransform(FRotator(0,Yaw,0),Center))==INDEX_NONE)
    {
        ++FurnitureFallbacks.FindOrAdd(Name);
        return false;
    }
    ++FurnitureInstances.FindOrAdd(Name);
    return true;
}

void AHQOfficeScene::FurnitureProxy(const FVector& Center,const FVector& Size,float Yaw)
{
    InvisibleWall(Center,Size,Yaw);
    ++FurnitureProxyCount;
}

void AHQOfficeScene::LogFurniture() const
{
    const auto N=[this](const TCHAR* Name){return FurnitureInstances.FindRef(FName(Name));};
    const auto F=[this](const TCHAR* Name){return FurnitureFallbacks.FindRef(FName(Name));};
    const int32 Chair=N(TEXT("SM_HQ_ErgoChair")), Arms=N(TEXT("SM_HQ_ChairArms")), Desk=N(TEXT("SM_HQ_Desk"));
    const int32 Cabinet=N(TEXT("SM_HQ_Cabinet")), Monitor=N(TEXT("SM_HQ_Monitor"));
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_FURNITURE verified=%d/5 batches=%d importedInstances=%d chair=%d desk=%d cabinet=%d monitor=%d visitorArms=%d collisionProxies=%d fallbackChair=%d fallbackDesk=%d fallbackCabinet=%d fallbackMonitor=%d optionalArmsMissing=%d"),
        FurnitureMeshes.Num(),FurnitureInstances.Num(),Chair+Arms+Desk+Cabinet+Monitor,
        Chair,Desk,Cabinet,Monitor,Arms,FurnitureProxyCount,F(TEXT("SM_HQ_ErgoChair")),
        F(TEXT("SM_HQ_Desk")),F(TEXT("SM_HQ_Cabinet")),F(TEXT("SM_HQ_Monitor")),F(TEXT("SM_HQ_ChairArms")));
}

void AHQOfficeScene::BuildChair(const FVector& Seat, float Yaw, bool bVisitor)
{
    const FRotator R(0,Yaw,0);
    const auto P = [&Seat,&R](float X,float Y,float Z){return Seat + R.RotateVector(FVector(X,Y,Z));};
    if(TryFurniture(TEXT("SM_HQ_ErgoChair"),Seat,Yaw))
    {
        // Same collision bounds and orientation as the old seat/back blocks:
        // only their redundant render meshes have been replaced.
        FurnitureProxy(P(0,0,-4),FVector(49,49,8),Yaw);
        FurnitureProxy(P(-26,0,31),FVector(7,53,60),Yaw);
        // Static meeting and guest chairs have sufficient clearance; never
        // attach armrests to active/animated workstation pilot chairs.
        if(bVisitor) TryFurniture(TEXT("SM_HQ_ChairArms"),Seat,Yaw);
        return;
    }
    Block(P(0,0,-4), FVector(49,49,8), TEXT("Textile"), true, Yaw);
    // Rigid contact block stays behind the seated figure. Shaped upholstery,
    // breathable inset and a central lumbar pad are inside the same footprint.
    Block(P(-26,0,31), FVector(7,53,60), TEXT("ChairMesh"), true, Yaw);
    Block(P(-26,0,60), FVector(8,47,5), TEXT("ChairTrim"), false, Yaw);
    for(float Side : {-1.f,1.f}) Block(P(-26,Side*25.f,30),FVector(8,3,60),TEXT("ChairTrim"),false,Yaw);
    for(int32 Rib=0;Rib<11;++Rib)
        Block(P(-22.4f,0,8+Rib*4.6f),FVector(.4f,42,1.1f),TEXT("ChairTrim"),false,Yaw);
    Block(P(-31,0,19), FVector(8,8,43), TEXT("Frame"), false, Yaw);
    Block(P(0,0,-7), FVector(47,47,2), TEXT("ChairTrim"), false, Yaw);
    // Model armrests are deliberately withheld on the rigged pilot seats:
    // this prevents new intersections with the calibrated wrist/forearm poses.
    Primitive(EPrimitive::Cyl,P(0,0,-27), FVector(8,8,43),TEXT("Metal"));
    for (int32 I=0; I<5; ++I)
    {
        const float A = I*72.f;
        const FVector D = FRotator(0,A,0).Vector()*17.f;
        Block(P(D.X,D.Y,-40), FVector(34,5,4), TEXT("Frame"),false,Yaw+A);
        const FVector Wheel=P(D.X*1.8f,D.Y*1.8f,-43);
        Primitive(EPrimitive::Cyl,Wheel,FVector(9.5f,9.5f,5.5f),TEXT("Frame"),false,FRotator(90.f,Yaw+A+90.f,0.f));
        Primitive(EPrimitive::Ball,Wheel,FVector(4.6f,4.6f,4.6f),TEXT("Metal"));
    }
}

void AHQOfficeScene::BuildDesk(const FVector& Top)
{
    const auto P=[&Top](float X,float Y,float Z){return Top+FVector(X,Y,Z);};
    if(TryFurniture(TEXT("SM_HQ_Desk"),Top))
    {
        FurnitureProxy(P(0,0,-2),FVector(86,150,4));
        for(float X : {-33.f,33.f}) for(float Y : {-66.f,66.f})
            FurnitureProxy(P(X,Y,-39),FVector(5,5,74));
    }
    else
    {
        Block(P(0,0,-2), FVector(86,150,4), TEXT("Wood"));
        Block(P(-42.8f,0,-2),FVector(.4f,150,3.5f),TEXT("WoodEdge"),false);
        for(float Side : {-1.f,1.f}) Block(P(0,Side*74.8f,-2),FVector(86,.4f,3.5f),TEXT("WoodEdge"),false);
        for(int32 Grain=0;Grain<7;++Grain)
            Block(P(-36.f+Grain*11.5f,0,.035f),FVector(.07f,146,.06f),TEXT("WoodGrain"),false);
        for(float X : {-33.f,33.f}) for(float Y : {-66.f,66.f})
            Block(P(X,Y,-39), FVector(5,5,74), TEXT("Frame"));
    }
    if(TryFurniture(TEXT("SM_HQ_Cabinet"),FVector(Top.X,Top.Y+66.f,FloorZ)))
    {
        FurnitureProxy(P(0,66,-28),FVector(65,33,56));
        for(int32 I=0;I<3;++I)
            FurnitureProxy(P(-34,66,-10.f-I*18.f),FVector(3,30,16));
    }
    else
    {
        Block(P(0,66,-28), FVector(65,33,56), TEXT("WoodDark"));
        for(int32 I=0; I<3; ++I)
        {
            Block(P(-34,66,-10.f-I*18.f),FVector(3,30,16),TEXT("Wood"));
            Block(P(-37,66,-8.f-I*18.f),FVector(2,11,2),TEXT("Metal"),false);
        }
    }
    if(TryFurniture(TEXT("SM_HQ_Monitor"),P(26,0,0)))
    {
        // Small restrained display accents sit just in front of the
        // imported matte glass (rather than buried in the new shell).
        Block(P(22.48f,-8,35),FVector(.12f,32,2.1f),TEXT("ScreenBlue"),false);
        Block(P(22.48f,-9,28),FVector(.12f,20,1.3f),TEXT("ScreenGreen"),false);
        Block(P(22.48f,13,20),FVector(.12f,15,1.4f),TEXT("ScreenBlue"),false);
    }
    else
    {
        Block(P(27,0,28),FVector(6,59,35),TEXT("Frame"),false);
        Block(P(23.5f,0,28),FVector(1,54,30),TEXT("Screen"),false);
        Block(P(22.8f,-8,35),FVector(1,32,3),TEXT("ScreenBlue"),false);
        Block(P(22.8f,-9,28),FVector(1,20,1.8f),TEXT("ScreenGreen"),false);
        Block(P(22.8f,13,20),FVector(1,15,2),TEXT("ScreenBlue"),false);
        Block(P(29,0,10),FVector(6,6,20),TEXT("Frame"),false);
        Block(P(26,0,1.5f),FVector(22,25,3),TEXT("Frame"),false);
    }
    Block(P(-19,0,1.5f),FVector(17,44,3),TEXT("Frame"),false);
    for(int32 Row=0; Row<4; ++Row) for(int32 Key=0; Key<14; ++Key)
        Block(P(-25.f+Row*3.5f,-19.f+Key*2.9f,3.4f),FVector(2.5f,2.4f,.8f),TEXT("Textile"),false);
    Block(P(-17,33,.35f),FVector(22,19,.6f),TEXT("Pad"),false);
    Primitive(EPrimitive::Ball,P(-17,33,2.5f),FVector(12,7,5),TEXT("Frame"));
    Block(P(-21,33,4.6f),FVector(2.8f,1.5f,1),TEXT("ChairTrim"),false);
    Block(P(28,-58,23),FVector(22,17,45),TEXT("Frame"),false);
    for (int32 Slot=0;Slot<5;++Slot)
        Block(P(16.8f,-58,9.f+Slot*3.f),FVector(1,12,1),TEXT("Metal"),false);
    Block(P(-14,-50,.3f),FVector(23,30,.6f),TEXT("Paper"),false);
    Block(P(-6,-57,1),FVector(13,1,1),TEXT("Frame"),false);
    Link(P(30,6,18),P(35,6,1.2f),.75f,TEXT("Frame"));
    Link(P(35,6,1.2f),P(35,-36,1.2f),.75f,TEXT("Frame"));
    Link(P(35,-36,1.2f),P(30,-49,5),.75f,TEXT("Frame"));
    // Acoustic fabric modesty panel along rear edge.
    Block(P(41,0,20),FVector(4,148,40),TEXT("FabricLight"),false);
}

void AHQOfficeScene::BuildMeetingRoom()
{
    const FVector C(1730,375,76);
    Block(C-FVector(0,0,3),FVector(320,145,6),TEXT("WoodDark"));
    for(float X:{-130.f,130.f}) for(float Y:{-53.f,53.f})
        Block(C+FVector(X,Y,-40),FVector(8,8,72),TEXT("Frame"));
    for(float X:{-112.f,0.f,112.f})
    {
        BuildChair(FVector(C.X+X,C.Y-125,SeatHeight),90,true);
        BuildChair(FVector(C.X+X,C.Y+125,SeatHeight),-90,true);
    }
    Block(FVector(2187,375,155),FVector(9,220,124),TEXT("Frame"));
    Block(FVector(2180,375,155),FVector(3,210,115),TEXT("ScreenBlue"),false);
    Block(FVector(2157,375,51),FVector(58,230,101),TEXT("WoodDark"));
    for(float X:{-105.f,0.f,105.f})
    {
        Block(C+FVector(X,-18,1),FVector(24,32,1.5f),TEXT("Paper"),false);
        Block(C+FVector(X+3,-24,2),FVector(14,1,1),TEXT("Frame"),false);
        Primitive(EPrimitive::Cyl,C+FVector(X,28,4.5f),FVector(8,8,9),TEXT("Ceramic"));
    }
    Block(C+FVector(0,0,.8f),FVector(18,65,1.6f),TEXT("Frame"),false);
    // Front-facing room plaque mounted on the partition lintel.
    RoomSign(TEXT("TOPLANTI"),FVector(1289,350,270));
}

void AHQOfficeScene::BuildExecutiveRoom()
{
    const FVector C(1810,-360,78);
    Block(C-FVector(0,0,3),FVector(105,245,6),TEXT("WoodDark"));
    for(float X:{-42.f,42.f}) for(float Y:{-110.f,110.f})
        Block(C+FVector(X,Y,-39),FVector(8,8,72),TEXT("Frame"));
    BuildChair(FVector(1940,-360,SeatHeight),180);
    BuildChair(FVector(1680,-425,SeatHeight),0,true);
    BuildChair(FVector(1680,-295,SeatHeight),0,true);
    Block(C+FVector(-23,0,28),FVector(6,75,40),TEXT("Frame"),false);
    Block(C+FVector(-19,0,28),FVector(1,67,34),TEXT("ScreenBlue"),false);
    Block(C+FVector(-23,0,3),FVector(25,34,5),TEXT("Frame"),false);
    for(int32 I=0; I<5; ++I)
    {
        const FVector P(2135,-555+I*92.f,101);
        Block(P,FVector(70,88,202),TEXT("WoodDark"));
        Block(P+FVector(-37,0,-2),FVector(3,80,184),TEXT("Wood"));
        Block(P+FVector(-40,30,-5),FVector(3,5,16),TEXT("Metal"),false);
    }
    Block(C+FVector(8,50,.7f),FVector(32,40,1.4f),TEXT("Pad"),false);
    Block(C+FVector(8,50,2),FVector(23,28,1.5f),TEXT("Paper"),false);
    Primitive(EPrimitive::Cyl,C+FVector(17,-78,4),FVector(9,9,8),TEXT("Ceramic"));
    RoomSign(TEXT("YONETIM"),FVector(1289,-350,270));
}

void AHQOfficeScene::BuildLounge()
{
    // Organic-looking seating blockout and small planter elements.
    const FVector C(-1080,-435,43);
    Block(C,FVector(310,83,36),TEXT("Textile"));
    Block(C+FVector(0,43,31),FVector(310,22,62),TEXT("Textile"));
    for(float X:{-150.f,150.f})
        Block(C+FVector(X,0,17),FVector(22,105,34),TEXT("Textile"));
    for(float X:{-100.f,0.f,100.f})
        Block(C+FVector(X,-6,20),FVector(95,65,12),TEXT("FabricLight"),false);
    Block(FVector(-1080,-565,40),FVector(145,65,6),TEXT("WoodDark"));
    for(float X:{-55.f,55.f}) for(float Y:{-24.f,24.f})
        Block(FVector(-1080+X,-565+Y,20),FVector(5,5,40),TEXT("Frame"));
    // Low-pile rug and objects lend a softer material palette to the break area.
    Block(FVector(-1080,-510,.35f),FVector(275,220,.6f),TEXT("Acoustic"),false);
    Block(FVector(-1080,-565,44),FVector(28,21,2),TEXT("Paper"),false);
    Primitive(EPrimitive::Cyl,FVector(-1125,-565,48),FVector(8,8,10),TEXT("Ceramic"));
    BuildPlant(FVector(-1375,-595,0));
    RoomSign(TEXT("DINLENME"),FVector(-689,-385,270),0);
    RoomSign(TEXT("DINLENME"),FVector(-1060,-107,270),90);
}

void AHQOfficeScene::BuildTechnicalRoom()
{
    for(int32 I=0; I<4; ++I)
    {
        const FVector P(-1330,265+I*100.f,112);
        Block(P,FVector(105,83,224),TEXT("Frame"));
        Block(P+FVector(53,0,0),FVector(2,75,212),TEXT("Metal"),false);
        for(int32 Shelf=0; Shelf<9; ++Shelf)
        {
            Block(P+FVector(55,0,-91+Shelf*21.f),FVector(4,68,18),TEXT("Screen"),false);
            Block(P+FVector(58,-26,-91+Shelf*21.f),FVector(2,5,4),TEXT("ScreenGreen"),false);
        }
    }
    Block(FVector(-940,580,76),FVector(86,145,5),TEXT("Wood"));
    for(float X:{-33.f,33.f}) for(float Y:{-60.f,60.f})
        Block(FVector(-940+X,580+Y,38),FVector(5,5,76),TEXT("Frame"));
    BuildChair(FVector(-1030,580,SeatHeight));
    RoomSign(TEXT("TEKNIK"),FVector(-689,385,270),0);
    RoomSign(TEXT("TEKNIK"),FVector(-1060,107,270),-90);
}

void AHQOfficeScene::BuildAnnexEntranceWall()
{
    // This is the only alteration to the original envelope: two deliberate
    // doorways through the east wall, in existing clear strips (not furniture).
    // Original wall thickness, height, Y bounds and finish are retained.
    const auto Span=[this](float A,float B)
    {
        Block(FVector(XMax,(A+B)*.5f,160),FVector(18,B-A,320),TEXT("OverviewWall"));
    };
    Span(YMin,-137.f);
    Span(-7.f,505.f);
    Span(645.f,YMax);
    const auto Door=[this](float A,float B)
    {
        for(float Y:{A,B})
            Block(FVector(XMax,Y,110),FVector(18,7,220),TEXT("OverviewWallFrame"));
        Block(FVector(XMax,(A+B)*.5f,270),FVector(18,B-A,100),TEXT("OverviewWallFrame"));
        RoomSign(TEXT("YENI KANAT"),FVector(XMax-12,(A+B)*.5f,270),180.f);
        RoomSign(TEXT("ANA OFIS"),FVector(XMax+12,(A+B)*.5f,270),0.f);
    };
    Door(-137.f,-7.f);  // executive: between the last cabinet (Y=-143) and the divider
    Door(505.f,645.f);  // meeting: north of the media cabinet (Y=490)
}

void AHQOfficeScene::BuildAnnexHallPartition(float Y,float X0,float X1,float DoorX)
{
    // Corridor-side glazing proxy: 148cm door, sill, mullions and sealed panes.
    // Blocking volume deliberately stops at the opening; overview can see in.
    const auto Span=[this,Y](float A,float B)
    {
        const float L=B-A, X=(A+B)*.5f;
        Block(FVector(X,Y,40),FVector(L,12,80),TEXT("Frame"));
        Block(FVector(X,Y,82),FVector(L,14,5),TEXT("Metal"));
        Block(FVector(X,Y,CeilingZ-6),FVector(L,14,10),TEXT("Frame"));
        const int32 Panes=FMath::Max(1,FMath::CeilToInt(L/150.f));
        for(int32 I=0;I<=Panes;++I)
            Block(FVector(A+L*I/Panes,Y,195),FVector(5,12,230),TEXT("Frame"));
        Block(FVector(X,Y,145),FVector(L,1,2),TEXT("GlazingMark"),false);
        InvisibleWall(FVector(X,Y,195),FVector(L,8,230));
    };
    constexpr float HalfDoor=74.f;
    const float A=DoorX-HalfDoor, B=DoorX+HalfDoor;
    Span(X0,A);
    Span(B,X1);
    for(float X:{A,B})
        Block(FVector(X,Y,160),FVector(7,14,320),TEXT("Frame"));
    Block(FVector(DoorX,Y,270),FVector(B-A,14,100),TEXT("Frame"));
}

void AHQOfficeScene::BuildAnnexChair(const FVector& Seat,float Yaw)
{
    // Same approved local chair where present; lighter, conservative visitor
    // blockout otherwise. Additional rooms cannot multiply the main 12 pilot
    // chairs' more expensive fallback or change their rig contact tolerances.
    const FRotator R(0,Yaw,0);
    const auto P=[&Seat,&R](float X,float Y,float Z){return Seat+R.RotateVector(FVector(X,Y,Z));};
    if(TryFurniture(TEXT("SM_HQ_ErgoChair"),Seat,Yaw))
    {
        FurnitureProxy(P(0,0,-4),FVector(49,49,8),Yaw);
        FurnitureProxy(P(-26,0,31),FVector(7,53,60),Yaw);
        return;
    }
    Block(P(0,0,-4),FVector(46,46,8),TEXT("Textile"),true,Yaw);
    Block(P(-24,0,25),FVector(7,47,50),TEXT("ChairMesh"),true,Yaw);
    Block(P(-25,0,49),FVector(8,45,4),TEXT("ChairTrim"),false,Yaw);
    for(float X:{-17.f,17.f}) for(float Y:{-17.f,17.f})
        Block(P(X,Y,-26),FVector(4,4,43),TEXT("Frame"),false,Yaw);
}

void AHQOfficeScene::BuildArchiveRoom()
{
    // Quiet reading room, 520 x 565cm gross, south-west cell.
    // Fixed shelving is out of the door and reading circulation strip.
    const FVector C(2760,-640,115);
    Block(C,FVector(420,50,230),TEXT("WoodDark"));
    for(int32 Row=0;Row<4;++Row)
    {
        const float Z=28.f+Row*54.f;
        Block(FVector(C.X,-611,Z),FVector(420,8,3),TEXT("Wood"));
        for(int32 Book=0;Book<7;++Book)
        {
            const float H=25.f+float((Book*3+Row)%5)*4.f;
            const float W=20.f+float((Book+Row*2)%4)*4.f;
            const FName Covers[]={TEXT("Paper"),TEXT("FabricLight"),TEXT("ScreenBlue"),TEXT("Wood")};
            Block(FVector(2593.f+Book*56.f,-607,Z+1.5f+H*.5f),
                  FVector(W,8,H),Covers[(Book+Row)%4],false);
        }
    }
    for(float X:{2552.f,2760.f,2968.f})
        Block(FVector(X,-612,118),FVector(5,8,218),TEXT("Wood"),false);
    const FVector T(2760,-382,76);
    Block(T-FVector(0,0,3),FVector(150,98,6),TEXT("Wood"));
    for(float X:{-62.f,62.f}) for(float Y:{-37.f,37.f})
        Block(T+FVector(X,Y,-39),FVector(5,5,74),TEXT("Frame"));
    BuildAnnexChair(FVector(T.X-118,T.Y,SeatHeight),0.f);
    BuildAnnexChair(FVector(T.X+118,T.Y,SeatHeight),180.f);
    Block(T+FVector(-24,0,1),FVector(25,32,2),TEXT("Paper"),false);
    Block(T+FVector(26,-15,1.6f),FVector(23,29,3),TEXT("WoodDark"),false);
    Block(T+FVector(3,30,1),FVector(11,1.4f,1.4f),TEXT("Metal"),false);
    Primitive(EPrimitive::Cyl,T+FVector(48,33,2),FVector(16,16,4),TEXT("Frame"));
    Link(T+FVector(48,33,4),T+FVector(48,33,37),2.2f,TEXT("Metal"));
    Block(T+FVector(48,26,37),FVector(16,22,5),TEXT("Light"),false);
    RoomSign(TEXT("ARSIV"),FVector(2760,-103,270),90.f);
}

void AHQOfficeScene::BuildDesignStudio()
{
    // Design bench + central sample table; no obstacle at the hall entrance.
    const FVector T(2760,394,76);
    Block(T-FVector(0,0,3),FVector(184,110,6),TEXT("Wood"));
    for(float X:{-77.f,77.f}) for(float Y:{-43.f,43.f})
        Block(T+FVector(X,Y,-39),FVector(6,6,74),TEXT("Frame"));
    BuildAnnexChair(FVector(T.X-136,T.Y,SeatHeight),0.f);
    BuildAnnexChair(FVector(T.X+136,T.Y,SeatHeight),180.f);
    Block(FVector(2760,625,43),FVector(316,70,86),TEXT("WoodDark"));
    Block(FVector(2760,625,89),FVector(324,74,6),TEXT("Wood"));
    for(float X:{2660.f,2760.f,2860.f})
    {
        Block(FVector(X,588,43),FVector(94,3,78),TEXT("Wood"));
        Block(FVector(X+28,585,55),FVector(20,3,3),TEXT("Metal"),false);
    }
    // Material pin-up board against the adjacent room wall, not in circulation.
    Block(FVector(3009,395,158),FVector(6,205,130),TEXT("Frame"),false);
    Block(FVector(3004,395,158),FVector(3,193,116),TEXT("Acoustic"),false);
    const FName Papers[]={TEXT("Paper"),TEXT("FabricLight"),TEXT("ScreenBlue"),TEXT("Wood")};
    for(int32 I=0;I<4;++I)
        Block(FVector(3001,325+I*46.f,181),FVector(2,40,43),Papers[I],false);
    for(int32 I=0;I<3;++I)
        Block(FVector(3001,340+I*55.f,125),FVector(2,50,26),Papers[(I+1)%4],false);
    Block(T+FVector(-26,-10,1),FVector(53,42,2),TEXT("Paper"),false);
    Block(T+FVector(39,17,2),FVector(26,29,4),TEXT("FabricLight"),false);
    Block(T+FVector(18,-20,1.5f),FVector(32,3,2),TEXT("WoodDark"),false);
    Block(T+FVector(-25,17,3),FVector(1.3f,32,1.5f),TEXT("Frame"),false);
    // Three tangible material samples on the workbench.
    for(int32 I=0;I<3;++I)
        Block(FVector(2680+I*70.f,626,96),FVector(50,38,8),Papers[I],false);
    RoomSign(TEXT("TASARIM"),FVector(2760,103,270),-90.f);
}

void AHQOfficeScene::BuildTeaKitchen()
{
    // Base cabinet faces, split countertop around a shallow steel basin,
    // fridge, kettle and a compact upholstered tea nook. No simulated devices.
    Block(FVector(3300,-625,43),FVector(496,78,86),TEXT("WoodDark"));
    for(float X:{3105.f,3201.f,3297.f,3393.f,3489.f})
    {
        Block(FVector(X,-584,43),FVector(92,3,78),TEXT("Wood"));
        Block(FVector(X+24,-581,62),FVector(18,3,3),TEXT("Metal"),false);
    }
    Block(FVector(3216,-625,90),FVector(328,80,8),TEXT("FabricLight"));
    Block(FVector(3499,-625,90),FVector(98,80,8),TEXT("FabricLight"));
    Block(FVector(3415,-655,90),FVector(70,20,8),TEXT("FabricLight"));
    Block(FVector(3415,-593,90),FVector(70,16,8),TEXT("FabricLight"));
    Block(FVector(3415,-623,88.5f),FVector(70,42,3),TEXT("Metal"),false);
    Block(FVector(3415,-623,90.1f),FVector(63,35,.3f),TEXT("ChairMesh"),false);
    for(float X:{3382.f,3448.f}) Block(FVector(X,-623,94),FVector(4,42,2),TEXT("Metal"),false);
    for(float Y:{-643.f,-603.f}) Block(FVector(3415,Y,94),FVector(70,4,2),TEXT("Metal"),false);
    Link(FVector(3415,-653,93),FVector(3415,-653,119),3.8f,TEXT("Metal"));
    Link(FVector(3415,-653,119),FVector(3415,-632,119),3.5f,TEXT("Metal"));
    Link(FVector(3415,-632,119),FVector(3415,-632,112),3.f,TEXT("Metal"));
    Block(FVector(3540,-407,98),FVector(88,69,196),TEXT("Ceramic"));
    Block(FVector(3494,-407,98),FVector(4,65,192),TEXT("FabricLight"),false);
    Block(FVector(3489,-428,130),FVector(5,4,38),TEXT("Frame"),false);
    Block(FVector(3490,-407,145),FVector(1,61,1.5f),TEXT("Frame"),false);
    Primitive(EPrimitive::Cyl,FVector(3264,-623,105),FVector(17,17,22),TEXT("Metal"));
    Primitive(EPrimitive::Cyl,FVector(3264,-623,116),FVector(15,15,3),TEXT("Frame"));
    for(float X:{3155.f,3185.f})
        Primitive(EPrimitive::Cyl,FVector(X,-621,99),FVector(9,9,10),TEXT("Ceramic"));
    // Low bench and small round tea table, with a clear route east and south.
    Block(FVector(3093,-353,44),FVector(76,150,42),TEXT("Textile"));
    Block(FVector(3054,-353,77),FVector(17,150,68),TEXT("Textile"));
    for(float Y:{-407.f,-333.f})
        Block(FVector(3099,Y,68),FVector(64,68,7),TEXT("FabricLight"),false);
    const FVector T(3250,-350,76);
    Primitive(EPrimitive::Cyl,T-FVector(0,0,3),FVector(104,104,6),TEXT("WoodDark"),true);
    Primitive(EPrimitive::Cyl,T-FVector(0,0,39),FVector(10,10,72),TEXT("Frame"));
    Primitive(EPrimitive::Cyl,T-FVector(0,0,73),FVector(55,55,6),TEXT("Frame"),true);
    BuildAnnexChair(FVector(3365,-350,SeatHeight),180.f);
    Primitive(EPrimitive::Cyl,T+FVector(-20,-14,5),FVector(9,9,10),TEXT("Ceramic"));
    Block(T+FVector(15,12,1.5f),FVector(22,16,3),TEXT("Paper"),false);
    RoomSign(TEXT("MUTFAK"),FVector(3310,-103,270),90.f);
}

void AHQOfficeScene::BuildFlexMeetingRoom()
{
    // A four-seat huddle/project room separate from the existing six-seat
    // boardroom. Chairs never project into the 148cm entrance opening.
    const FVector T(3310,400,76);
    Block(T-FVector(0,0,3),FVector(210,96,6),TEXT("WoodDark"));
    for(float X:{-86.f,86.f}) for(float Y:{-36.f,36.f})
        Block(T+FVector(X,Y,-39),FVector(6,6,74),TEXT("Frame"));
    for(float X:{-69.f,69.f})
    {
        BuildAnnexChair(FVector(T.X+X,T.Y-99,SeatHeight),90.f);
        BuildAnnexChair(FVector(T.X+X,T.Y+99,SeatHeight),-90.f);
        Block(T+FVector(X,0,1),FVector(26,31,2),TEXT("Paper"),false);
    }
    Block(FVector(3587,400,154),FVector(7,162,96),TEXT("Frame"),false);
    Block(FVector(3582,400,154),FVector(2,153,86),TEXT("ScreenBlue"),false);
    Block(FVector(3580,400,166),FVector(.3f,126,2),TEXT("ScreenGreen"),false);
    Block(FVector(3029,400,155),FVector(6,176,106),TEXT("Frame"),false);
    Block(FVector(3033,400,155),FVector(3,166,96),TEXT("Paper"),false);
    for(int32 I=0;I<3;++I)
        Block(FVector(3035,347+I*52.f,170),FVector(1,34,2),TEXT("ScreenBlue"),false);
    Block(FVector(3037,400,103),FVector(10,145,3),TEXT("Metal"),false);
    RoomSign(TEXT("PROJE"),FVector(3310,103,270),-90.f);
}

void AHQOfficeScene::BuildAnnex()
{
    constexpr float AnnexMax=3600.f, LobbyEnd=2500.f, DividerX=3020.f, HallEdge=115.f;
    const float W=AnnexMax-XMax, D=YMax-YMin, Mid=(AnnexMax+XMax)*.5f;
    int32 Before=0;
    for(const auto& Pair:Batches) if(Pair.Value) Before+=Pair.Value->GetInstanceCount();
    // Same full-depth blocking slab, zero-height walking datum and visual seam
    // cadence as the main building. A single tiled-color surface plus narrow
    // joint strips avoids another 240+ tile actors/instances in this wing.
    Block(FVector(Mid,0,-12),FVector(W,D,24),TEXT("Seam"));
    Block(FVector(Mid,0,.1f),FVector(W,D,.2f),TEXT("Tile2"),false);
    for(float X=XMax+90.f;X<AnnexMax;X+=90.f)
        Block(FVector(X,0,.22f),FVector(.6f,D,.08f),TEXT("Seam"),false);
    for(float Y=YMin+90.f;Y<YMax;Y+=90.f)
        Block(FVector(Mid,Y,.22f),FVector(W,.6f,.08f),TEXT("Seam"),false);
    // Coarser suspended grid in the quieter wing, all overhead batches hidden
    // in overview while their original structural collision remains intact.
    Block(FVector(Mid,0,CeilingZ+7),FVector(W,D,14),TEXT("OverviewRoof"));
    for(float X=XMax;X<=AnnexMax;X+=70.f)
        Block(FVector(X,0,CeilingZ-3),FVector(2.5f,D,7),TEXT("OverviewGrid"),false);
    for(float Y=YMin;Y<=YMax;Y+=70.f)
        Block(FVector(Mid,Y,CeilingZ-3),FVector(W,2.5f,7),TEXT("OverviewGrid"),false);
    Block(FVector(AnnexMax,0,160),FVector(18,D,320),TEXT("OverviewWall"));
    Block(FVector(Mid,YMin,160),FVector(W,18,320),TEXT("OverviewWall"));
    Block(FVector(Mid,YMax,40),FVector(W,14,80),TEXT("OverviewWallFrame"));
    Block(FVector(Mid,YMax,310),FVector(W,14,20),TEXT("OverviewWallFrame"));
    for(float X=XMax;X<=AnnexMax;X+=145.f)
        Block(FVector(X,YMax,190),FVector(6,14,225),TEXT("OverviewWallFrame"));
    InvisibleWall(FVector(Mid,YMax,195),FVector(W,8,230));
    Block(FVector(Mid,YMax,145),FVector(W,1.2f,2),TEXT("OverviewWallFrame"),false);
    Block(FVector(Mid,1040,-8),FVector(W,720,16),TEXT("OverviewExteriorFloor"),false);
    Block(FVector(Mid,1390,185),FVector(W,15,370),TEXT("OverviewExteriorWall"),false);
    for(float X=XMax+150.f;X<AnnexMax;X+=460.f)
    {
        Block(FVector(X,1280,180),FVector(50,50,360),TEXT("OverviewExteriorBeam"),false);
        Block(FVector(X,1280,85),FVector(54,54,16),TEXT("OverviewExteriorBand"),false);
        Block(FVector(X,1115,343),FVector(42,550,30),TEXT("OverviewExteriorBeam"),false);
    }
    Block(FVector(Mid,1120,355),FVector(W,38,30),TEXT("OverviewExteriorBeam"),false);
    // 300cm west lobby links both original doors with a continuous 230cm hall.
    // Divider ends stop at the hall walls; no crossbar in the walking lane.
    for(float X:{LobbyEnd,DividerX})
        for(float Side:{-1.f,1.f})
            Block(FVector(X,Side*(HallEdge+YMax)*.5f,160),
                  FVector(12,YMax-HallEdge,320),TEXT("Concrete"));
    for(float Y:{-HallEdge,HallEdge})
    {
        BuildAnnexHallPartition(Y,LobbyEnd,DividerX,2760.f);
        BuildAnnexHallPartition(Y,DividerX,AnnexMax,3310.f);
    }
    BuildArchiveRoom();
    BuildDesignStudio();
    BuildTeaKitchen();
    BuildFlexMeetingRoom();
    // Only shadowless small-area fills: old office key lights stay untouched.
    for(float X:{2760.f,3310.f})
        for(float Y:{-405.f,405.f})
            CeilingLight(FVector(X,Y,285),2300.f,false);
    CeilingLight(FVector(2350,0,285),1900.f,false);
    CeilingLight(FVector(2780,0,285),1800.f,false);
    CeilingLight(FVector(3320,0,285),1800.f,false);
    int32 After=0;
    for(const auto& Pair:Batches) if(Pair.Value) After+=Pair.Value->GetInstanceCount();
    // Two old-wall doorway assemblies add only a small fixed number of meshes;
    // this count reports the full annex ISM addition separately from that cut.
    UE_LOG(LogTemp,Display,TEXT("AHQ_NATIVE_ANNEX rooms=4 bounds=(2200,-680)-(3600,680) instances=%d hallCm=230"),After-Before);
}

void AHQOfficeScene::BuildOffice()
{
    const float Width=XMax-XMin, Depth=YMax-YMin, XMid=(XMin+XMax)*.5f;
    Block(FVector(XMid,0,-12),FVector(Width,Depth,24),TEXT("Seam"));
    // Large-format rectified porcelain; instanced finish instead of 1000 actors.
    constexpr float Tile=90.f;
    const FName Grades[]={TEXT("Tile1"),TEXT("Tile2"),TEXT("Tile3"),TEXT("Tile4")};
    int32 Col=0;
    for(float X=XMin;X<XMax;X+=Tile,++Col)
    {
        int32 Row=0;
        for(float Y=YMin;Y<YMax;Y+=Tile,++Row)
        {
            const float W=FMath::Min(Tile,XMax-X),D=FMath::Min(Tile,YMax-Y);
            // Cut border tiles to the exact perimeter. Hash avoids a repeated
            // checkerboard and keeps visuals stable without random runtime state.
            const uint32 Grade = (uint32(Col)*73856093u ^ uint32(Row)*19349663u)%4u;
            Block(FVector(X+W*.5f,Y+D*.5f,.1f),FVector(FMath::Max(.1f,W-.6f),FMath::Max(.1f,D-.6f),.2f),Grades[Grade],false);
        }
    }
    Block(FVector(XMid,0,CeilingZ+7),FVector(Width,Depth,14),TEXT("OverviewRoof"));
    // Black open-grid ceiling inspired by the supplied real-world office shots.
    for(float X=XMin;X<=XMax;X+=35.f)
        Block(FVector(X,0,CeilingZ-3),FVector(2.5f,Depth,7),TEXT("OverviewGrid"),false);
    for(float Y=YMin;Y<=YMax;Y+=35.f)
        Block(FVector(XMid,Y,CeilingZ-3),FVector(Width,2.5f,7),TEXT("OverviewGrid"),false);
    Block(FVector(XMin,0,160),FVector(18,Depth,320),TEXT("OverviewWall"));
    BuildAnnexEntranceWall();
    Block(FVector(XMid,YMin,160),FVector(Width,18,320),TEXT("OverviewWall"));
    // Large concrete/stone courses, varied faces and slim recessed joints.
    for(float X=XMin+10.f;X<XMax-10.f;X+=260.f)
    {
        const float W=FMath::Min(260.f,XMax-10.f-X);
        for(int32 Course=0;Course<5;++Course)
            Block(FVector(X+W*.5f,YMin+9.4f,32.f+Course*64.f),FVector(W-.9f,.9f,63.2f),
                (Course+FMath::FloorToInt((X-XMin)/260.f))%2 ? TEXT("OverviewStone2"):TEXT("OverviewStone3"),false);
    }
    // Exterior factory-facing glass wall: low wall, charcoal mullions and a
    // clear physical boundary. Real glass/shaders replace this glazing proxy.
    Block(FVector(XMid,YMax,40),FVector(Width,14,80),TEXT("OverviewWallFrame"));
    Block(FVector(XMid,YMax,310),FVector(Width,14,20),TEXT("OverviewWallFrame"));
    for(float X=XMin;X<=XMax;X+=145.f)
        Block(FVector(X,YMax,190),FVector(6,14,225),TEXT("OverviewWallFrame"));
    InvisibleWall(FVector(XMid,YMax,195),FVector(Width,8,230));
    Block(FVector(XMid,YMax,145),FVector(Width,1.2f,2),TEXT("OverviewWallFrame"),false);
    BuildFactoryBackdrop();
    // Glass office partitions with real unobstructed 140cm openings.
    BuildGlassPartition(1300,-680,0,-350,142);
    BuildGlassPartition(1300,0,680,350,142);
    Block(FVector(1750,0,160),FVector(900,12,320),TEXT("Concrete"));
    BuildGlassPartition(-700,-680,-115,-385,145);
    BuildGlassPartition(-700,115,680,385,145);
    // The entry corridor remains 230cm wide between lounge and technical room.
    for(float Y:{-115.f,115.f})
    {
        Block(FVector(-1075,Y,160),FVector(750,12,320),TEXT("WoodDark"));
        // Three vertical veneer accent panels along each side of the entry;
        // all remain flush so the 230 cm corridor is unchanged.
        for(int32 I=0;I<7;++I)
            Block(FVector(-1394.f+I*105.f,Y-FMath::Sign(Y)*6.5f,160),FVector(101,1,316),TEXT("Wood"),false);
    }
    // Warm wood columns and storage against the solid exterior wall.
    for(float X:{-600.f,300.f,1195.f,2040.f})
        Block(FVector(X,YMin+16,160),FVector(45,25,320),TEXT("WoodDark"));
    for(float X:{-460.f,-325.f,-190.f})
    {
        Block(FVector(X,YMin+26,88),FVector(126,46,176),TEXT("WoodDark"));
        Block(FVector(X,YMin+51,88),FVector(118,4,168),TEXT("Wood"));
        Block(FVector(X+40,YMin+55,90),FVector(5,3,19),TEXT("Metal"),false);
    }
    for(int32 I=0;I<12;++I)
    {
        BuildDesk(AgentDeskTransform(I).GetLocation());
        BuildChair(AgentSeatTransform(I).GetLocation());
    }
    BuildPlant(FVector(1190,635,0));
    BuildPlant(FVector(-580,635,0));
    BuildMeetingRoom();
    BuildExecutiveRoom();
    BuildLounge();
    BuildTechnicalRoom();
    BuildAnnex();
    for(float X:{-1080.f,-420.f,230.f,850.f,1720.f})
        for(float Y:{-440.f,0.f,440.f})
            CeilingLight(FVector(X,Y,285),2600.f,Y==0.f&&(X==230.f||X==1720.f));
    BuildOfficeFill();
    // Permanent room sign crossbeam stays above walkable clearance.
    Block(FVector(-700,0,282),FVector(18,230,48),TEXT("Frame"),false);
    RoomSign(TEXT("AJAN HQ"),FVector(-712,0,282));
    RoomSign(TEXT("CALISMA ALANI"),FVector(-688,0,282),0);
}





