#include "HQStatusHUD.h"
#include "HQSnapshotBridge.h"
#include "Engine/Canvas.h"
#include "EngineUtils.h"

namespace {
const FLinearColor Panel(.028f,.049f,.075f,.94f), Card(.066f,.093f,.135f,.94f),
    Text(.92f,.95f,.98f,1), Muted(.58f,.69f,.79f,1), Accent(.97f,.68f,.42f,1),
    Green(.36f,.88f,.61f,1), Amber(.98f,.73f,.39f,1), Red(.99f,.49f,.47f,1);
FString CountText(int32 Count) { return Count < 0 ? TEXT("-") : FString::FromInt(Count); }
FString StateText(EHQSnapshotHealth Health, const FDateTime& Last)
{
    const TCHAR* Label = Health == EHQSnapshotHealth::Live ? TEXT("CANLI") :
        Health == EHQSnapshotHealth::Stale ? TEXT("ESKI") :
        Health == EHQSnapshotHealth::Unavailable ? TEXT("DOGRULANAMADI") : TEXT("BEKLENIYOR");
    if (Last.GetTicks() <= 0) return FString(Label);
    const double Age = FMath::Max(0.0, (FDateTime::UtcNow() - Last).GetTotalSeconds());
    return FString::Printf(TEXT("%s | son kayit %.0f sn"), Label, Age);
}
FString PhaseText(const FString& Phase)
{
    if (Phase == TEXT("working")) return TEXT("Calisiyor");
    if (Phase == TEXT("waiting")) return TEXT("Bekliyor");
    if (Phase == TEXT("idle")) return TEXT("Bosta");
    return TEXT("Bilinmiyor");
}
FLinearColor PhaseColor(const FString& Phase)
{
    return Phase == TEXT("working") ? Green : Phase == TEXT("waiting") ? Amber : Muted;
}
}

void AHQStatusHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || Canvas->ClipX < 360 || Canvas->ClipY < 260) return;
    if (!Bridge.IsValid())
        for (TActorIterator<AHQSnapshotBridge> It(GetWorld()); It; ++It) { Bridge = *It; break; }
    const AHQSnapshotBridge* B = Bridge.Get();
    const FDateTime Now=FDateTime::UtcNow();
    const bool QueueLive=B&&B->bPortfolioAvailable&&(Now-B->LastPortfolioFetchUtc).GetTotalSeconds()<=15.;
    const bool AgentLive=B&&B->bAgentsConnected&&(Now-B->LastAgentFetchUtc).GetTotalSeconds()<=15.&&(Now-B->AgentObservedUtc).GetTotalSeconds()<=30.;
    const FHQCompanySummary S=B?AHQSnapshotBridge::Summarize(B->Tasks,QueueLive,B->Agents,AgentLive):FHQCompanySummary();
    const EHQSnapshotHealth QHealth=B?(B->bPortfolioAvailable&&!QueueLive?EHQSnapshotHealth::Stale:B->PortfolioHealth):EHQSnapshotHealth::NotChecked;
    const EHQSnapshotHealth AHealth=B?(B->bAgentsConnected&&!AgentLive?EHQSnapshotHealth::Stale:B->AgentHealth):EHQSnapshotHealth::NotChecked;
    const bool Wide = Canvas->ClipX >= 920;
    const float Left = 20, Top = 20, W = FMath::Min(420.f, Canvas->ClipX - 40.f);
    const float RowH = 42, pad = 13;
    const float AvailableH = Canvas->ClipY - 40;
    const bool Detailed = AvailableH >= 370;
    const float Height = Detailed ? FMath::Min(455.f, AvailableH) : FMath::Min(335.f, AvailableH);

    auto Fit = [this](const FString& Value, float Width, float Scale) {
        FString Out = Value.Left(110);
        float TW = 0, TH = 0;
        GetTextSize(Out, TW, TH, nullptr, Scale);
        if (TW <= Width) return Out;
        while (Out.Len() > 1) {
            Out.LeftChopInline(1);
            const FString Trial = Out + TEXT("...");
            GetTextSize(Trial, TW, TH, nullptr, Scale);
            if (TW <= Width) return Trial;
        }
        return FString(TEXT("..."));
    };
    auto Line = [this, &Fit](const FString& Value, FLinearColor Color, float X, float Y, float Width, float Scale=1.f) {
        DrawText(Fit(Value, Width, Scale), Color, X, Y, nullptr, Scale);
    };
    if(!bManagementExpanded){
        const float CompactW=FMath::Min(W,360.f);
        DrawRect(Panel,Left,Top,CompactW,80.f);DrawRect(Accent,Left,Top,CompactW,2);
        Line(TEXT("AJAN HQ   |   UNREAL PC"),Accent,Left+10,Top+9,CompactW-20,1.05f);
        Line(FString::Printf(TEXT("Gorev %s   Ajan %s   Engel %s"),*CountText(S.Tasks),*CountText(S.Agents),*CountText(S.Blocked)),Text,Left+10,Top+29,CompactW-20,.9f);
        Line(FString::Printf(TEXT("Kuyruk: %s  |  OpenBot: %s"),QueueLive?TEXT("CANLI"):TEXT("?"),AgentLive?TEXT("CANLI"):TEXT("?")),QueueLive&&AgentLive?Green:Muted,Left+10,Top+47,CompactW-20,.83f);
        Line(TEXT("H: yonetim E: profil V: ustten Q: kalite M: web"),Muted,Left+10,Top+64,CompactW-20,.76f);
        if(!SelectedAgentId.IsEmpty()){
            const FHQAgentSnapshot* A=AgentLive?B->Agents.FindByPredicate([this](const FHQAgentSnapshot& Value){return Value.Id==SelectedAgentId;}):nullptr;
            const float CW=FMath::Min(350.f,Canvas->ClipX-40.f),CX=(Canvas->ClipX-CW)*.5f,CY=Canvas->ClipY-92.f;
            DrawRect(Panel,CX,CY,CW,72.f);DrawRect(Accent,CX,CY,CW,2);
            Line(A?A->DisplayName:TEXT("Profil dogrulanamadi"),Accent,CX+10,CY+8,CW-20);
            Line(A?A->Role:TEXT("Canli veri bekleniyor"),Muted,CX+10,CY+29,CW-20,.85f);
            Line(A?PhaseText(A->Phase):TEXT("Bilinmiyor"),A?PhaseColor(A->Phase):Muted,CX+10,CY+49,CW-20,.85f);
        }
        return;
    }
    DrawRect(Panel, Left, Top, W, Height);
    DrawRect(Accent, Left, Top, W, 3);
    Line(TEXT("AJAN HQ  /  YONETIM MERKEZI"), Accent, Left+pad, Top+12, W-2*pad, 1.21f);
    Line(TEXT("UNREAL PC   |   SALT OKUNUR"), Muted, Left+pad, Top+34, W-2*pad, .88f);

    Line(TEXT("Kuyruk: ") + (B ? StateText(QHealth, B->LastPortfolioFetchUtc) : TEXT("BEKLENIYOR")),
        QueueLive ? Green : Muted, Left+pad, Top+52, W-2*pad, .95f);
    Line(TEXT("OpenBot: ") + (B ? StateText(AHealth, B->AgentObservedUtc) : TEXT("BEKLENIYOR")),
        AgentLive ? Green : Muted, Left+pad, Top+70, W-2*pad, .95f);

    const float CellW = (W-2*pad-10)/3;
    const struct { const TCHAR* Label; int32 Value; FLinearColor Color; } Cells[] = {
        {TEXT("TOPLAM"), S.Tasks, Text}, {TEXT("AKTIF"), S.Running, Green}, {TEXT("SIRADA"), S.Queued, Text},
        {TEXT("QA"), S.Review, Accent}, {TEXT("ENGELLI"), S.Blocked, Red}, {TEXT("KARAR"), S.AwaitingOwner, Amber}
    };
    for (int32 I=0; I<6; ++I)
    {
        const float X = Left+pad+(I%3)*(CellW+5), Y = Top+91+(I/3)*(RowH+5);
        DrawRect(Card, X, Y, CellW, RowH);
        Line(Cells[I].Label, Muted, X+7, Y+4, CellW-14, .78f);
        Line(CountText(Cells[I].Value), Cells[I].Value < 0 ? Muted : Cells[I].Color, X+7, Y+17, CellW-14, 1.14f);
    }
    Line(TEXT("Tamamlanan: ") + CountText(S.Done) + TEXT("  |  Ajan: ") + CountText(S.Agents),
        Text, Left+pad, Top+191, W-2*pad, 1.f);
    if (Height >= 272)
    {
        Line(TEXT("Calisiyor ") + CountText(S.Working) + TEXT("  /  Bekliyor ") + CountText(S.Waiting) +
            TEXT("  /  Bosta ") + CountText(S.Idle) + TEXT("  /  ? ") + CountText(S.Unknown),
            Muted, Left+pad, Top+211, W-2*pad, .88f);
    }
    if (Detailed)
    {
        Line(TEXT("YONETIM GUNDEMI"), Accent, Left+pad, Top+238, W-2*pad, .95f);
        int32 Listed = 0;
        const int32 MaxRows = FMath::Clamp(FMath::FloorToInt((Height-300)/23), 0, 5);
        if (!QueueLive) Line(TEXT("Gundem bilinmiyor; kuyruk dogrulanmadi."), Muted, Left+pad, Top+260, W-2*pad, .85f);
        else if (S.Blocked+S.AwaitingOwner+S.Review == 0) Line(TEXT("Engel, karar veya QA bekleyen is yok."), Muted, Left+pad, Top+260, W-2*pad, .85f);
        else
        {
            const FString AgendaStates[] = {TEXT("blocked"),TEXT("awaiting_owner"),TEXT("review")};
            for (const FString& State : AgendaStates)
                for (const FHQTaskSnapshot& T : B->Tasks)
                {
                    if (Listed >= MaxRows || T.Status != State) continue;
                    const TCHAR* Label = State == TEXT("blocked") ? TEXT("ENGEL") : State == TEXT("review") ? TEXT("QA") : TEXT("KARAR");
                    Line(FString(Label)+TEXT("  ")+T.Title, State == TEXT("blocked") ? Red : Amber,
                        Left+pad, Top+260+Listed*23, W-2*pad, .88f);
                    ++Listed;
                }
            if (Listed < S.Blocked+S.AwaitingOwner+S.Review)
                Line(FString::Printf(TEXT("+%d gundem maddesi"), S.Blocked+S.AwaitingOwner+S.Review-Listed), Muted,
                    Left+pad, Top+260+Listed*23, W-2*pad, .83f);
        }
    }
    if (Height >= 315)
        Line(TEXT("WASD / V / E / H / Q / M: web yonetim"), Muted, Left+pad, Top+Height-20, W-2*pad, .82f);

    if(!SelectedAgentId.IsEmpty()){
        const FHQAgentSnapshot* Selected=AgentLive?B->Agents.FindByPredicate([this](const FHQAgentSnapshot& A){return A.Id==SelectedAgentId;}):nullptr;
        const float CW=FMath::Min(370.f,Canvas->ClipX-40.f), CX=(Canvas->ClipX-CW)*.5f, CY=Canvas->ClipY-112.f;
        DrawRect(Panel,CX,CY,CW,92.f);DrawRect(Accent,CX,CY,CW,3.f);
        Line(Selected?Selected->DisplayName:TEXT("Profil dogrulanamadi"),Accent,CX+12,CY+11,CW-24);
        Line(Selected?Selected->Role:TEXT("Canli baglanti bekleniyor"),Muted,CX+12,CY+34,CW-24,.9f);
        Line(Selected?PhaseText(Selected->Phase):TEXT("Durum bilinmiyor"),Selected?PhaseColor(Selected->Phase):Muted,CX+12,CY+54,CW-24,.9f);
        Line(TEXT("Salt okunur profil | E: yeni secim / P: sayfa"),Muted,CX+12,CY+73,CW-24,.75f);
    }
    if (!Wide) return;
    const float RightW = FMath::Min(310.f, Canvas->ClipX*.29f), X = Canvas->ClipX-RightW-20;
    const int32 MaxAgents = FMath::Max(0,FMath::FloorToInt((AvailableH-62)/31));
    const int32 N = AgentLive ? FMath::Min(B->Agents.Num(), MaxAgents) : 0;
    const float RH = AgentLive ? 61+N*31 : 91;
    DrawRect(Panel, X, Top, RightW, RH);
    DrawRect(Accent, X, Top, RightW, 3);
    Line(TEXT("CANLI AJAN PROFILLERI"), Accent, X+pad, Top+12, RightW-2*pad, 1.05f);
    if (!AgentLive)
    {
        Line(TEXT("Durum dogrulanamadi"), Muted, X+pad, Top+35, RightW-2*pad, .9f);
        Line(TEXT("Sahte profil gosterilmez."), Muted, X+pad, Top+54, RightW-2*pad, .84f);
        return;
    }
    Line(FString::Printf(TEXT("%d / %d profil | faaliyet degil, durum kaydi"), N, B->Agents.Num()),
        Muted, X+pad, Top+32, RightW-2*pad, .83f);
    for (int32 I=0; I<N; ++I)
    {
        const FHQAgentSnapshot& A = B->Agents[I];
        const float Y = Top+52+I*31;
        if (I%2 == 0) DrawRect(Card, X+7, Y-2, RightW-14, 29);
        DrawRect(PhaseColor(A.Phase), X+pad, Y+3, 4, 9);
        const FString Phase = PhaseText(A.Phase);
        Line(A.DisplayName, Text, X+pad+9, Y, RightW-100, .92f);
        Line(Phase, PhaseColor(A.Phase), X+RightW-83, Y, 72, .82f);
        Line(A.Role, Muted, X+pad+9, Y+14, RightW-2*pad-9, .8f);
    }
}




