<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import { advantage, d20, disadvantage } from '../icons'
</script>

# Initiative

Shows everyone at the table whose turn it is in a fight. Switch the plugin on in the campaign under **Settings** → **Plugins**.

## Start a fight {#start}

Open **Initiative** (<UiIcon :icon="d20" />) on the right.

1. Player characters already take part. Add monsters under **Not in the fight** with a click.
2. Enter the initiative of everyone. The highest number goes first.
3. Click **Start the fight**.

A group such as 1a to 1d acts together. Before the fight, click its number to split it.

To give a token its initiative in advance, enter it in the token list under **More actions** (<UiIcon icon="more" />) → **Settings**.

## During the fight {#fight}

The order is at the edge, in your view and on the shared display. Whoever is up comes first, and the token glows on the map.

| Key | Effect |
| --- | --- |
| <kbd>N</kbd> | The next one is up. |
| <kbd>Shift</kbd> + <kbd>N</kbd> | One step back. |

## D&D rules {#dnd}

The setting **D&D rules** adds dice: a d20 (<UiIcon :icon="d20" />) plus the **Initiative bonus** of the token. The app rolls for monsters at the start. You enter what the players roll at the table.

- **Advantage** (<UiIcon :icon="advantage" />) and **Disadvantage** (<UiIcon :icon="disadvantage" />): of two dice, the higher or the lower one counts.
- **Surprised**: disadvantage for all monsters.
- **Initiative 20**: a turn of its own at 20, for example for the surroundings.

## Settings {#settings}

In the campaign under **Settings** → **Plugins**.

| Setting | Effect |
| --- | --- |
| **Take part from the start** | Who fights without being added. |
| **Equal initiative** | Who goes first when the numbers are equal. |
| **Groups act together** | When off, every token acts on its own. |
| **Order on the shared display** | Top, bottom or not at all. |
| **Size on the shared display** | Larger when the players sit further away. |
| **Initiative of monsters** | Only with D&D rules: roll, or always 10 + initiative bonus. |
