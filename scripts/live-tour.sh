#!/bin/bash
# Live tour: real app running on a wallpaper desktop + real mouse interaction + scrot captures
set -x
cd /home/user/desktop-cat
OUT=/home/user/desktop-cat/screenshots
export XDG_CONFIG_HOME=$HOME/xdg/config XDG_CACHE_HOME=$HOME/xdg/cache XDG_DATA_HOME=$HOME/xdg/data
export LD_LIBRARY_PATH=$HOME/gtk-min/usr/lib/x86_64-linux-gnu:$HOME/gtk-min/usr/lib

# paint wallpaper on the root window
display -window root /tmp/wallpaper.jpg &
sleep 1

# launch the REAL app
npx electron . --disable-dev-shm-usage &
APP_PID=$!
sleep 8

# discover windows
xdotool search --onlyvisible --name "." 2>/dev/null | while read id; do
  echo "WIN $id => $(xdotool getwindowname $id 2>/dev/null)"
done | grep -v -E "WIN [0-9]+ => $" | head -10

# natural roaming shots (the engine moves her by itself)
for i in 1 2 3 4; do
  scrot -o "$OUT/live-roam-$i.png"
  echo "scrot roam $i"
  sleep 6
done

# find the pet window (the transparent overlay) = the one that is not the panel
PANEL=$(xdotool search --name "Panel" | head -1)
PETFIRST=$(xdotool search --name "Desktop Cat" | head -1)
echo "PANEL=$PANEL PET=$PETFIRST"

# click ON the cat window = real petting interaction
if [ -n "$PETFIRST" ]; then
  eval $(xdotool getwindowgeometry --shell $PETFIRST)
  CX=$((X + WIDTH/2)); CY=$((Y + HEIGHT/2))
  xdotool mousemove $CX $CY click 1
  sleep 1
  scrot -o "$OUT/live-petting-click.png"
  echo "scrot petting-click at $CX,$CY"
fi

# click panel buttons if the panel is found (feed = 2nd button area)
if [ -n "$PANEL" ]; then
  eval $(xdotool getwindowgeometry --shell $PANEL)
  echo "panel geom X=$X Y=$Y W=$WIDTH H=$HEIGHT"
  scrot -o "$OUT/live-panel-visible.png"
fi

kill $APP_PID 2>/dev/null
sleep 2
echo "LIVE_TOUR_DONE"
