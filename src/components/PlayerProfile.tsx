import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Building2, MapPin, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PlayerProfileProps {
  player: {
    name: string;
    photo: string | null;
    team: string;
    department?: string;
    unit?: string;
  } | null;
  open: boolean;
  onClose: () => void;
}

export const PlayerProfile = ({ player, open, onClose }: PlayerProfileProps) => {
  const navigate = useNavigate();

  if (!player) return null;

  const handleViewFullProfile = () => {
    onClose();
    navigate(`/player/${encodeURIComponent(player.name)}`);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-card text-card-foreground border-border">
        <div className="flex flex-col items-center space-y-6 py-4">
          {/* Player Photo */}
          <div className="relative w-32 h-32 rounded-full overflow-hidden border-4 border-primary shadow-2xl">
            {player.photo ? (
              <img
                src={player.photo}
                alt={player.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                <span className="text-4xl font-bold text-primary">
                  {player.name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>

          {/* Player Details */}
          <div className="text-center space-y-4 w-full">
            <div>
              <h2 className="text-2xl font-bold text-foreground">{player.name}</h2>
              <p className="text-muted-foreground mt-1">Team: {player.team}</p>
            </div>

            {(player.department || player.unit) && (
              <div className="space-y-2 pt-4 border-t border-border">
                {player.department && (
                  <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <Building2 className="h-4 w-4 text-primary" />
                    <span className="text-sm">{player.department}</span>
                  </div>
                )}
                {player.unit && (
                  <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <MapPin className="h-4 w-4 text-secondary" />
                    <span className="text-sm">{player.unit}</span>
                  </div>
                )}
              </div>
            )}

            {/* View Full Profile Button */}
            <Button 
              onClick={handleViewFullProfile}
              className="bg-primary hover:bg-primary/90 text-primary-foreground mt-4"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              View Full Profile
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
