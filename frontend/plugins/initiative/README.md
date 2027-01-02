# Initiative

The plugin runs the initiative of a fight. It shows everyone at the table whose
turn it is and who comes next.

![A map with tokens, and the turn order above it](preview.svg)

## How it works

Another tab appears on the right, next to **Scenes** and **Tokens**:
**Initiative**. It shows who takes part in the fight. Player characters take
part automatically. Monsters are listed below under **Not in the fight** and are
added with a click.

The initiative of every fighter is entered there. After **Start the fight**, the
fighter with the highest number goes first, and the others follow in descending
order.

A group, such as 1a to 1d, shares one initiative and acts together. Before the
fight, a click on its number splits it. Each of its tokens then acts on its own.

### During the fight

The order appears at the edge of the screen. In the game master's view, it is at
the top. On the shared display, it is at the top or at the bottom, depending on
the setting. Whoever is up comes first, and the token glows on the map.

The arrows before and after the order go back or on by one turn. The keys
<kbd>N</kbd> (on) and <kbd>Shift</kbd> + <kbd>N</kbd> (back) do the same.
Fighters who join later take their place as soon as their initiative is entered.

## Extensions

The plugin can be adapted to certain game systems. So far, it supports the D&D
rules. They are switched on in the settings of the plugin.

### D&D rules

The initiative of the monsters can be rolled: one by one with the die next to
the fighter, or with **Roll all** for all that have no value yet. Monsters
without a value are rolled automatically at the start of the fight. The game
master enters what the players roll at the table.

The **Initiative bonus** is added to the roll of the d20. It is saved with the
token in the token list. If the wolf has +2 there, this applies to every wolf on
the map, also in later fights. It can be changed in the **Initiative** tab, or
in the token list under **More actions** → **Settings**.

With **Advantage**, the higher of two rolls counts, with **Disadvantage** the
lower one. Both are set for each fighter. **Surprised** gives all monsters
disadvantage at once.

**Initiative 20** adds a turn at 20 to the order, for example for events in the
surroundings.

## Settings

The plugin is added and set up in the campaign under **Settings** → **Plugins**.
The default of each setting is bold.

### General

| Setting | Options | Description |
| --- | --- | --- |
| Take part from the start | **Only players**, Everyone, No one | Sets who takes part in the fight automatically. |
| Equal initiative | **Chance decides**, Players first, Monsters first, Game master decides | Sets who goes first when the numbers are equal. |
| Groups act together | **On**, Off | Gives all tokens of a group, for example 1a to 1d, one shared initiative. |
| Order on the shared display | **Top**, Bottom, Do not show | Sets where the players see the order. |
| Size of the order on the shared display | **Small**, Medium, Large | Sets how large the order is for the players. |
| Show the round | **On**, Off | Shows in the order which round it is. |
| Highlight the token whose turn it is | **On**, Off | Makes the token whose turn it is glow on the map. |

### D&D rules

| Setting | Options | Description |
| --- | --- | --- |
| D&D rules | On, **Off** | Uses the rules of D&D for the initiative. |
| Roll for monsters without a value | **On**, Off | Rolls for monsters that have no initiative yet when the fight starts, or that join later. |
