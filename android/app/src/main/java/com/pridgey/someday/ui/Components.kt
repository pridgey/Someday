package com.pridgey.someday.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CameraAlt
import androidx.compose.material.icons.outlined.Checkroom
import androidx.compose.material.icons.outlined.Chair
import androidx.compose.material.icons.outlined.FlightTakeoff
import androidx.compose.material.icons.outlined.Laptop
import androidx.compose.material.icons.outlined.Spa
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage

/** A paper card with a hairline border, like .card on the web. */
@Composable
fun SomedayCard(
    modifier: Modifier = Modifier,
    color: Color = Palette.Card,
    onClick: (() -> Unit)? = null,
    padding: Dp = 18.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = MaterialTheme.shapes.large
    Surface(
        modifier = modifier,
        shape = shape,
        color = color,
        border = BorderStroke(1.dp, Palette.Line),
        onClick = onClick ?: {},
        enabled = onClick != null,
    ) {
        Column(Modifier.padding(padding), content = content)
    }
}

/** Small uppercase label ("YOUR LISTS"). */
@Composable
fun MiniLabel(text: String, modifier: Modifier = Modifier, color: Color = Palette.Muted, icon: ImageVector? = null) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(14.dp), tint = color)
            Spacer(Modifier.width(6.dp))
        }
        Text(text.uppercase(), style = MaterialTheme.typography.labelSmall, color = color)
    }
}

/** Serif page title with an optional italic, green ending ("Turn wanting into *a when.*"). */
@Composable
fun PageHeader(eyebrow: String, title: String, emphasis: String = "", description: String? = null, modifier: Modifier = Modifier) {
    Column(modifier) {
        MiniLabel(eyebrow)
        Spacer(Modifier.height(8.dp))
        Text(
            buildAnnotatedString {
                append(title)
                if (emphasis.isNotEmpty()) {
                    append(" ")
                    withStyle(SpanStyle(fontStyle = FontStyle.Italic, color = Palette.ForestLight)) { append(emphasis) }
                }
            },
            style = MaterialTheme.typography.displaySmall,
        )
        if (description != null) {
            Spacer(Modifier.height(8.dp))
            Text(description, style = MaterialTheme.typography.bodyMedium, color = Palette.InkSoft)
        }
    }
}

@Composable
fun Pill(
    text: String,
    modifier: Modifier = Modifier,
    background: Color = Palette.LimeSoft,
    color: Color = Palette.Forest,
    icon: ImageVector? = null,
) {
    Row(
        modifier.clip(CircleShape).background(background).padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(12.dp), tint = color)
            Spacer(Modifier.width(4.dp))
        }
        Text(text, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = color, fontFamily = Sans, maxLines = 1)
    }
}

/** An outlined chip for a store link; opens it when tapped. */
@Composable
fun StoreChip(name: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier
            .clip(CircleShape)
            .border(1.dp, Palette.LineStrong, CircleShape)
            .background(Palette.CardBright)
            .clickable(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(name, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = Sans, maxLines = 1)
        Spacer(Modifier.width(4.dp))
        Icon(Icons.AutoMirrored.Outlined.OpenInNew, null, Modifier.size(12.dp), tint = Palette.Muted)
    }
}

@Composable
fun SomedayProgress(value: Long, max: Long, modifier: Modifier = Modifier, track: Color = Palette.PaperDeep, fill: Color = Palette.Forest) {
    val fraction = if (max <= 0) 0f else (value.toFloat() / max).coerceIn(0f, 1f)
    Canvas(modifier.fillMaxWidth().height(7.dp)) {
        val r = CornerRadius(size.height / 2)
        drawRoundRect(track, cornerRadius = r)
        if (fraction > 0f) drawRoundRect(fill, size = Size(size.width * fraction, size.height), cornerRadius = r)
    }
}

/** A ring with the percentage inside, for the savings outlook. */
@Composable
fun ProgressRing(fraction: Float, modifier: Modifier = Modifier, color: Color = Palette.Lime, track: Color = Color(0x33FFFFFF)) {
    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = 9.dp.toPx()
            val inset = stroke / 2
            val arcSize = Size(size.width - stroke, size.height - stroke)
            drawArc(track, 0f, 360f, false, Offset(inset, inset), arcSize, style = androidx.compose.ui.graphics.drawscope.Stroke(stroke))
            drawArc(color, -90f, 360f * fraction.coerceIn(0f, 1f), false, Offset(inset, inset), arcSize,
                style = androidx.compose.ui.graphics.drawscope.Stroke(stroke, cap = StrokeCap.Round))
        }
        Text("${(fraction * 100).toInt()}%", color = Palette.OnForest, fontFamily = Serif, fontSize = 20.sp)
    }
}

fun categoryIcon(category: String): ImageVector = when (category) {
    "Tech" -> Icons.Outlined.Laptop
    "Home" -> Icons.Outlined.Chair
    "Travel" -> Icons.Outlined.FlightTakeoff
    "Style" -> Icons.Outlined.Checkroom
    "Hobby" -> Icons.Outlined.CameraAlt
    "Wellness" -> Icons.Outlined.Spa
    else -> Icons.Outlined.AutoAwesome
}

private fun categoryTint(category: String): Pair<Color, Color> = when (category) {
    "Tech" -> Color(0xFFE4EEE6) to Palette.Forest
    "Home" -> Color(0xFFF3E4D6) to Color(0xFF8A4B26)
    "Travel" -> Color(0xFFDBE7F3) to Color(0xFF2B5A85)
    "Style" -> Color(0xFFF8E1E1) to Color(0xFF9C3B3B)
    "Hobby" -> Color(0xFFEFE4D0) to Color(0xFF6B5427)
    "Wellness" -> Color(0xFFE2F2E4) to Color(0xFF2E7A48)
    else -> Color(0xFFECE6F5) to Color(0xFF5B4A86)
}

@Composable
fun CategoryBadge(category: String, size: Dp = 36.dp) {
    val (bg, fg) = categoryTint(category)
    Box(Modifier.size(size).clip(RoundedCornerShape(size * 0.3f)).background(bg), contentAlignment = Alignment.Center) {
        Icon(categoryIcon(category), null, Modifier.size(size * 0.5f), tint = fg)
    }
}

/** An item's photo, falling back to its category badge when there's none or it fails to load. */
@Composable
fun Thumb(url: String?, category: String, size: Dp = 40.dp) {
    if (url == null) {
        CategoryBadge(category, size)
        return
    }
    SubcomposeAsyncImage(
        model = url,
        contentDescription = null,
        contentScale = ContentScale.Crop,
        modifier = Modifier.size(size).clip(RoundedCornerShape(size * 0.3f)),
        loading = { Box(Modifier.fillMaxSize().background(Palette.PaperDeep)) },
        error = { CategoryBadge(category, size) },
    )
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier, icon: ImageVector? = null, action: @Composable RowScope.() -> Unit = {}) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        MiniLabel(text, icon = icon)
        Spacer(Modifier.weight(1f))
        action()
    }
}

@Composable
fun EmptyState(icon: ImageVector, title: String, description: String, modifier: Modifier = Modifier, action: @Composable () -> Unit = {}) {
    SomedayCard(modifier.fillMaxWidth(), padding = 28.dp) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(56.dp).clip(CircleShape).background(Palette.LimeSoft), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Palette.Forest)
            }
            Text(title, style = MaterialTheme.typography.headlineSmall, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Text(description, style = MaterialTheme.typography.bodyMedium, color = Palette.InkSoft, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Spacer(Modifier.height(4.dp))
            action()
        }
    }
}

/** Yes/no confirmation for things that can't be undone. */
@Composable
fun ConfirmDialog(
    title: String,
    text: String,
    confirm: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    danger: Boolean = true,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Palette.CardBright,
        title = { Text(title, style = MaterialTheme.typography.headlineSmall) },
        text = { Text(text, style = MaterialTheme.typography.bodyMedium, color = Palette.InkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) {
                Text(confirm, color = if (danger) MaterialTheme.colorScheme.error else Palette.Forest)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** The logo: the sun over the horizon, and "someday." */
@Composable
fun Logo(modifier: Modifier = Modifier, word: Boolean = true) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Canvas(Modifier.size(34.dp).clip(RoundedCornerShape(10.dp)).background(Palette.Forest)) {
            val w = size.width
            drawArc(Color(0xFFD8EF72), 180f, 180f, true, Offset(w * 0.22f, w * 0.34f), Size(w * 0.56f, w * 0.56f))
            drawLine(Color(0xFFF5F1E7), Offset(w * 0.17f, w * 0.72f), Offset(w * 0.83f, w * 0.72f), strokeWidth = w * 0.07f, cap = StrokeCap.Round)
        }
        if (word) {
            Spacer(Modifier.width(10.dp))
            Text(
                buildAnnotatedString {
                    append("someday")
                    withStyle(SpanStyle(color = Palette.Orange)) { append(".") }
                },
                fontFamily = Serif,
                fontSize = 24.sp,
                letterSpacing = (-0.5).sp,
            )
        }
    }
}

@Composable
fun KeyValue(label: String, value: String, modifier: Modifier = Modifier, light: Boolean = false) {
    Column(modifier) {
        Text(label.uppercase(), style = MaterialTheme.typography.labelSmall, color = if (light) Palette.OnForest.copy(alpha = 0.65f) else Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Spacer(Modifier.height(2.dp))
        Text(value, fontFamily = Serif, fontSize = 22.sp, color = if (light) Palette.OnForest else Palette.Ink, maxLines = 1)
    }
}

@Composable
fun rememberConfirm(): MutableConfirm = remember { MutableConfirm() }

/** Holds a pending confirmation so screens can show one ConfirmDialog. */
class MutableConfirm {
    var pending by mutableStateOf<Confirmation?>(null)
    fun ask(title: String, text: String, confirm: String, danger: Boolean = true, onConfirm: () -> Unit) {
        pending = Confirmation(title, text, confirm, danger, onConfirm)
    }

    @Composable
    fun Render() {
        val c = pending ?: return
        ConfirmDialog(c.title, c.text, c.confirm, { pending = null; c.onConfirm() }, { pending = null }, c.danger)
    }
}

data class Confirmation(val title: String, val text: String, val confirm: String, val danger: Boolean, val onConfirm: () -> Unit)
