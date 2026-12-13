package com.pridgey.someday.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.pridgey.someday.R

/** The web app's palette (src/styles.css :root). */
object Palette {
    val Paper = Color(0xFFF3F0E7)
    val PaperDeep = Color(0xFFEBE5D8)
    val Card = Color(0xFFFBFAF5)
    val CardBright = Color(0xFFFFFEF9)
    val Ink = Color(0xFF19261E)
    val InkSoft = Color(0xFF4D5B51)
    val Muted = Color(0xFF5F6D62)
    val Line = Color(0x1F19261E)
    val LineStrong = Color(0x3319261E)
    val Forest = Color(0xFF173F2E)
    val ForestDeep = Color(0xFF0E2D20)
    val ForestLight = Color(0xFF2F6049)
    val Lime = Color(0xFFD9EF72)
    val LimeSoft = Color(0xFFEEF6CF)
    val Orange = Color(0xFFD9673D)
    val OrangeSoft = Color(0xFFF9E6DC)
    val OrangeInk = Color(0xFF9B3F1D)
    val OnForest = Color(0xFFF5F2E7)
}

val Serif = FontFamily(
    Font(R.font.newsreader_regular, FontWeight.Normal),
    Font(R.font.newsreader_italic, FontWeight.Normal, FontStyle.Italic),
)

val Sans = FontFamily(
    Font(R.font.manrope_regular, FontWeight.Normal),
    Font(R.font.manrope_semibold, FontWeight.SemiBold),
    Font(R.font.manrope_bold, FontWeight.Bold),
    Font(R.font.manrope_extrabold, FontWeight.ExtraBold),
)

private val colors = lightColorScheme(
    primary = Palette.Forest,
    onPrimary = Palette.OnForest,
    primaryContainer = Palette.LimeSoft,
    onPrimaryContainer = Palette.Forest,
    secondary = Palette.ForestLight,
    onSecondary = Palette.OnForest,
    secondaryContainer = Palette.LimeSoft,
    onSecondaryContainer = Palette.Forest,
    tertiary = Palette.Orange,
    onTertiary = Color.White,
    tertiaryContainer = Palette.OrangeSoft,
    onTertiaryContainer = Palette.OrangeInk,
    background = Palette.Paper,
    onBackground = Palette.Ink,
    surface = Palette.Paper,
    onSurface = Palette.Ink,
    surfaceVariant = Palette.PaperDeep,
    onSurfaceVariant = Palette.Muted,
    surfaceContainerLowest = Palette.CardBright,
    surfaceContainerLow = Palette.Card,
    surfaceContainer = Palette.Card,
    surfaceContainerHigh = Palette.PaperDeep,
    surfaceContainerHighest = Palette.PaperDeep,
    outline = Palette.LineStrong,
    outlineVariant = Palette.Line,
    error = Color(0xFFB3261E),
)

private val base = Typography()

private val typography = Typography(
    displayLarge = TextStyle(fontFamily = Serif, fontSize = 56.sp, lineHeight = 56.sp, letterSpacing = (-0.03).em),
    displayMedium = TextStyle(fontFamily = Serif, fontSize = 44.sp, lineHeight = 46.sp, letterSpacing = (-0.03).em),
    displaySmall = TextStyle(fontFamily = Serif, fontSize = 36.sp, lineHeight = 38.sp, letterSpacing = (-0.03).em),
    headlineLarge = TextStyle(fontFamily = Serif, fontSize = 32.sp, lineHeight = 34.sp, letterSpacing = (-0.02).em),
    headlineMedium = TextStyle(fontFamily = Serif, fontSize = 28.sp, lineHeight = 31.sp, letterSpacing = (-0.02).em),
    headlineSmall = TextStyle(fontFamily = Serif, fontSize = 24.sp, lineHeight = 28.sp, letterSpacing = (-0.01).em),
    titleLarge = TextStyle(fontFamily = Serif, fontSize = 22.sp, lineHeight = 26.sp),
    titleMedium = TextStyle(fontFamily = Serif, fontSize = 19.sp, lineHeight = 23.sp),
    titleSmall = TextStyle(fontFamily = Sans, fontWeight = FontWeight.Bold, fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = base.bodyLarge.copy(fontFamily = Sans, fontSize = 16.sp),
    bodyMedium = base.bodyMedium.copy(fontFamily = Sans, fontSize = 14.sp),
    bodySmall = base.bodySmall.copy(fontFamily = Sans, fontSize = 12.sp),
    labelLarge = base.labelLarge.copy(fontFamily = Sans, fontWeight = FontWeight.Bold),
    labelMedium = base.labelMedium.copy(fontFamily = Sans, fontWeight = FontWeight.Bold),
    labelSmall = TextStyle(fontFamily = Sans, fontWeight = FontWeight.ExtraBold, fontSize = 10.sp, letterSpacing = 0.14.em),
)

private val shapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(26.dp),
    extraLarge = RoundedCornerShape(32.dp),
)

@Composable
fun SomedayTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colors, typography = typography, shapes = shapes, content = content)
}
