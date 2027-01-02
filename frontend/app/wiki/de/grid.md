<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import AlignDrawing from '../AlignDrawing.vue'
</script>

# Raster

Das Raster legt fest, wo Tokens auf der Karte einrasten. Auf neuen Karten wird es automatisch erkannt.

## Von Hand ausrichten {#align}

Passt das Raster nicht, öffne es mit <UiIcon icon="grid" /> oder <kbd>G</kbd>.

<AlignDrawing />

1. Wähle Quadrate (<UiIcon icon="square" />), Sechsecke (<UiIcon icon="hexPointy" /> <UiIcon icon="hexFlat" />) oder **Kein Raster** (<UiIcon icon="none" />). Ohne Raster bewegen sich Tokens frei.
2. Zieh den Rahmen auf ein paar Felder der Karte.
3. Zieh an den Ecken, bis die Linien übereinanderliegen.

Passt es am Rand der Karte noch nicht, ändere **Breite** und **Höhe** in kleinen Schritten.

## Einstellungen {#settings}

In der Spielrunde unter **Einstellungen** → **Spielfeld**.

**Größe eines Felds** legt fest, wie viel ein Feld misst, am Anfang 5 Fuß. Plugins zeigen Längen in der Einheit, die dort gewählt ist. Bei **Nur Felder** werden sie in Feldern gezählt.

Die übrigen Einstellungen sind am Anfang an.

| Einstellung | Ausgeschaltet |
| --- | --- |
| **Raster automatisch erkennen** | Neue Karten richtest du selbst aus. |
| **Tokens am Raster einrasten** | Tokens bleiben, wo du sie loslässt. |
| **Raster auf dem gemeinsamen Bildschirm zeigen** | Nur du siehst die Linien. |

## Tasten {#keys}

| Taste | Wirkung |
| --- | --- |
| <kbd>G</kbd> | Öffnet das Raster. |
| <kbd>Pfeiltasten</kbd> | Verschieben das Raster ein kleines Stück, mit <kbd>Umschalt</kbd> ein größeres. |
| <kbd>Alt</kbd> beim Ziehen | Legt einen Token frei ab, ohne Einrasten. |
