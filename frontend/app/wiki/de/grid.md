<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import AlignDrawing from '../AlignDrawing.vue'
</script>

# Raster

Das Raster sagt vtt-home, wo die Felder deiner Karte liegen. Liegt es genau auf der Karte, rasten Tokens in den Feldern ein und haben die passende Größe.

Du öffnest es in der Werkzeugleiste links mit <UiIcon icon="grid" /> oder mit der Taste <kbd>G</kbd>.

## Neue Karten {#new-maps}

Ist auf einer neuen Karte ein Raster aufgedruckt, wird es von selbst übernommen. Meistens musst du also gar nichts tun. Hat die Karte keins, bewegen sich Tokens frei.

Für Karten, die schon da sind, gibt es im Raster-Fenster den Knopf **Raster erkennen**.

Möchtest du neue Karten lieber selbst einstellen, schalte **Raster automatisch erkennen** in den **Einstellungen** der Spielrunde aus.

## Form der Felder {#shape}

- <UiIcon icon="square" /> **Quadrate**
- <UiIcon icon="hexPointy" /> **Sechsecke mit Spitze oben**
- <UiIcon icon="hexFlat" /> **Sechsecke mit flacher Seite oben**
- <UiIcon icon="none" /> **Kein Raster**, zum Beispiel für Landkarten: Tokens bleiben genau dort, wo du sie loslässt.

## Von Hand ausrichten {#align}

<AlignDrawing />

1. Zieh den Rahmen an eine Stelle, an der die Felder der Karte gut zu sehen sind.
2. Zieh an den Ecken, bis die Linien im Rahmen auf den Linien der Karte liegen.
3. Schau am Rand der Karte nach, ob es auch dort passt. Dafür muss **Raster anzeigen** an sein.

Für die letzten Pixel zoomst du heran oder nimmst die Pfeiltasten. Mit <kbd>Umschalt</kbd> werden die Schritte größer. Kennst du die Größe eines Feldes schon, trag sie bei **Breite** und **Höhe** ein.

<kbd>Esc</kbd> schließt das Raster-Fenster. Gespeichert wird von selbst.

## Tokens und Raster {#tokens}

Tokens rasten beim Loslassen im nächsten Feld ein, auch wenn das Raster ausgeblendet ist. Mit gedrückter <kbd>Alt</kbd>-Taste legst du einen Token frei ab. Soll das immer so sein, schalte **Tokens am Raster einrasten** in den **Einstellungen** der Spielrunde aus.

Bei Karten ohne Raster stellst du im Raster-Fenster die **Tokengröße** ein.

## Linien ein- und ausblenden {#lines}

**Raster anzeigen** zeichnet die Linien über die Karte. Sind auf der Karte schon welche aufgedruckt, brauchst du sie meistens nicht.

Sollen nur die Spieler keine Linien sehen, schalte **Raster auf dem gemeinsamen Bildschirm zeigen** in den **Einstellungen** der Spielrunde aus.

## Wenn etwas nicht passt {#problems}

### Das Raster wird nicht erkannt

Das kommt vor, wenn die Linien sehr schwach sind oder ein Muster auf der Karte sie überdeckt. Richte das Raster dann von Hand aus.

### Die Linien liegen neben den Feldern

Verschieb den ganzen Rahmen, bis sie passen. Die Größe der Felder bleibt dabei gleich.

### An einer Stelle passt es, weiter weg nicht mehr

Dann stimmt die Größe der Felder noch nicht ganz. Ändere **Breite** und **Höhe** in kleinen Schritten, bis es überall passt. Hilft das nicht, ist die Karte vermutlich schief eingescannt. Dreh sie in einem Bildprogramm gerade und füge sie neu hinzu.
