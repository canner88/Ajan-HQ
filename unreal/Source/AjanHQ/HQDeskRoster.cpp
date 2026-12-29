#include "HQDeskRoster.h"

namespace
{
struct FDeskModelKey { const TCHAR* Key; EHQCharacterPilotModel Model; };
const FDeskModelKey StandingKeys[]={
    {TEXT("aisha_formal"),EHQCharacterPilotModel::Aisha},
    {TEXT("daniel_formal"),EHQCharacterPilotModel::Daniel},
    {TEXT("kenji_formal"),EHQCharacterPilotModel::Kenji},
    {TEXT("andre_casual"),EHQCharacterPilotModel::Andre},
    {TEXT("arjun_smart"),EHQCharacterPilotModel::Arjun},
    {TEXT("emma_casual"),EHQCharacterPilotModel::Emma},
    {TEXT("leo_smart"),EHQCharacterPilotModel::Leo},
    {TEXT("mei_casual"),EHQCharacterPilotModel::Mei},
    {TEXT("olivia_smart"),EHQCharacterPilotModel::Olivia}
};
bool ValidId(const FString& Id)
{
    if(Id.Len()!=24)return false;
    for(TCHAR C:Id)if(!((C>='a'&&C<='f')||(C>='0'&&C<='9')))return false;
    return true;
}
bool FindModel(const FString& Key,EHQCharacterPilotModel& Model,bool& Sophia)
{
    Sophia=Key==TEXT("sophia_formal");
    if(Sophia){Model=EHQCharacterPilotModel::Elif;return true;}
    for(const FDeskModelKey& Entry:StandingKeys)if(Key==Entry.Key){Model=Entry.Model;return true;}
    return false;
}
}
FHQDeskRosterSelection FHQDeskRoster::SelectDeskRoster(const TArray<FHQAgentSnapshot>& Agents,
    bool bConnected,FDateTime ObservedUtc,FDateTime NowUtc,
    const TArray<EHQCharacterPilotModel>& AvailableModels,const TArray<int32>& AvailableSeats)
{
    FHQDeskRosterSelection Result;
    const double Age=(NowUtc-ObservedUtc).GetTotalSeconds();
    if(!bConnected||Age<-1.0||Age>30.0||Agents.Num()>20)return Result;
    Result.bConnected=true;Result.StandingReserved=0;Result.RemainingEligible=0;Result.MissingModel=0;Result.MissingSeat=0;
    TMap<FString,int32> Counts;
    for(const auto& Agent:Agents)if(ValidId(Agent.Id))++Counts.FindOrAdd(Agent.Id);
    TArray<FHQAgentSnapshot> Valid;
    for(const auto& Agent:Agents)
    {
        EHQCharacterPilotModel Model;bool Sophia=false;
        if(!ValidId(Agent.Id)||Counts.FindRef(Agent.Id)!=1||Agent.DisplayName.IsEmpty()||Agent.DisplayName==TEXT("HQ agent")||
            !FindModel(Agent.AvatarKey,Model,Sophia))continue;
        Valid.Add(Agent);
    }
    Valid.Sort([](const FHQAgentSnapshot& A,const FHQAgentSnapshot& B){return A.Id.Compare(B.Id,ESearchCase::CaseSensitive)<0;});
    // Reserve the same lexicographically first matching profile as each standing presenter.
    // Sophia has no standing identity reservation; Elif is a visual coordinator.
    TSet<FString> Reserved;
    for(const FDeskModelKey& Key:StandingKeys)
        if(const FHQAgentSnapshot* First=Valid.FindByPredicate([&Key](const FHQAgentSnapshot& A){return A.AvatarKey==Key.Key;}))
            Reserved.Add(First->Id);
    Result.StandingReserved=Reserved.Num();
    TArray<int32> Seats;
    for(int32 Seat:AvailableSeats)if(Seat>=0&&Seat<=11)Seats.AddUnique(Seat);
    Seats.Sort();
    if(Seats.Num()>11)Seats.SetNum(11);
    for(const auto& Agent:Valid)
    {
        if(Reserved.Contains(Agent.Id))continue;
        ++Result.RemainingEligible;
        EHQCharacterPilotModel Model;bool Sophia=false;
        if(!FindModel(Agent.AvatarKey,Model,Sophia)||!AvailableModels.Contains(Model)){++Result.MissingModel;continue;}
        if(Result.Entries.Num()>=Seats.Num()){++Result.MissingSeat;continue;}
        FHQDeskRosterEntry Entry;Entry.SeatIndex=Seats[Result.Entries.Num()];Entry.Model=Model;
        Entry.DisplayName=Agent.DisplayName.Left(64);Entry.bLiveProfile=true;Entry.bSophiaBase=Sophia;
        if(Agent.Phase==TEXT("working")||Agent.Phase==TEXT("waiting")||Agent.Phase==TEXT("idle"))Entry.ObservedPhase=Agent.Phase;
        Result.Entries.Add(MoveTemp(Entry));
    }
    return Result;
}
