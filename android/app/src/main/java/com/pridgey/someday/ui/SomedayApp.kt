package com.pridgey.someday.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Checklist
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.Session
import com.pridgey.someday.data.SomedayRepository
import com.pridgey.someday.data.Updater
import com.pridgey.someday.data.User
import com.pridgey.someday.data.friendlyError
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

enum class Tab(val label: String) { HOME("Overview"), WANTS("Wants"), SAVINGS("Savings"), SETTINGS("Settings") }

/** What the item editor is open on: a new item (optionally in a list) or an existing one. */
sealed interface EditorTarget {
    data class New(val listId: String?) : EditorTarget
    data class Existing(val itemId: String) : EditorTarget
}

/**
 * Shared actions for the screens: runs a change against the backend and reports how it went
 * in a snackbar, and opens the sheets and screens every page can reach.
 */
class AppActions(
    val repo: SomedayRepository,
    private val scope: CoroutineScope,
    private val snackbar: SnackbarHostState,
) {
    var tab by mutableStateOf(Tab.HOME)
    /** The list Wants is showing; null for all of them. */
    var wantsList by mutableStateOf<String?>(null)
    var giftLinkOpen by mutableStateOf(false)
    var editor by mutableStateOf<EditorTarget?>(null)
    /** The saving sheet: null closed, "" to pick an item, otherwise the item's id. */
    var savingFor by mutableStateOf<String?>(null)

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    /** Runs [block]; on success shows [done], on failure the friendly error. Returns whether it worked via [after]. */
    fun run(done: String? = null, after: (Boolean) -> Unit = {}, block: suspend () -> Unit) {
        scope.launch {
            val ok = try {
                block()
                true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                snackbar.showSnackbar(friendlyError(e))
                false
            }
            after(ok)
            if (ok && done != null) snackbar.showSnackbar(done)
        }
    }

    fun openList(listId: String?) {
        wantsList = listId
        tab = Tab.WANTS
        giftLinkOpen = false
    }

    fun go(to: Tab) {
        tab = to
        giftLinkOpen = false
    }
}

val LocalActions = staticCompositionLocalOf<AppActions> { error("No AppActions") }

@Composable
fun SomedayApp(repo: SomedayRepository, updater: Updater) {
    val session by repo.session.collectAsState()
    LaunchedEffect(Unit) { if (repo.session.value == Session.Restoring) repo.restore() }
    SomedayTheme {
        Box(Modifier.fillMaxSize().background(Palette.Paper)) {
            when (val s = session) {
                Session.Restoring -> Splash()
                Session.SignedOut -> AuthScreen(repo)
                is Session.SignedIn -> SignedInApp(repo, updater, s.user)
            }
        }
    }
}

@Composable
private fun Splash() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Logo() }
}

@Composable
private fun SignedInApp(repo: SomedayRepository, updater: Updater, user: User) {
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val actions = remember(repo) { AppActions(repo, scope, snackbar) }
    val data by repo.data.collectAsState()
    val loadError by repo.loadError.collectAsState()
    val wide = LocalConfiguration.current.screenWidthDp >= 600
    var lastRefresh by rememberSaveable { mutableStateOf(0L) }

    // Load the list here, not on the sign-in screen: that screen (and anything it started)
    // goes away the moment the session switches to signed in.
    LaunchedEffect(user.id) { if (repo.data.value == null) repo.refresh() }

    // Pick up changes made on the web or another device when coming back to the app.
    LifecycleResumeEffect(Unit) {
        val now = System.currentTimeMillis()
        if (lastRefresh != 0L && now - lastRefresh > 30_000) scope.launch { repo.refresh() }
        lastRefresh = now
        onPauseOrDispose { }
    }

    // Look for a new build on launch, and say so once if there is one.
    var updateOpen by remember { mutableStateOf(false) }
    LaunchedEffect(updater) {
        updater.checkIfDue()
        val release = updater.available ?: return@LaunchedEffect
        val go = snackbar.showSnackbar("Someday build ${release.build} is available", actionLabel = "Update")
        if (go == SnackbarResult.ActionPerformed) updateOpen = true
    }
    if (updateOpen) UpdateDialog(updater, onClose = { updater.dismiss(); updateOpen = false })

    BackHandler(enabled = actions.giftLinkOpen || actions.tab != Tab.HOME) {
        if (actions.giftLinkOpen) actions.giftLinkOpen = false else actions.tab = Tab.HOME
    }

    CompositionLocalProvider(LocalActions provides actions) {
        val current = data
        if (current == null) {
            LoadingOrError(loadError, onRetry = { scope.launch { repo.refresh() } }, onSignOut = repo::signOut)
            return@CompositionLocalProvider
        }
        Scaffold(
            containerColor = Palette.Paper,
            snackbarHost = { SnackbarHost(snackbar) },
            contentWindowInsets = WindowInsets.safeDrawing,
            bottomBar = { if (!wide) BottomBar(actions) },
            floatingActionButton = {
                if (!wide && !actions.giftLinkOpen && actions.tab != Tab.SETTINGS) {
                    FloatingActionButton(
                        onClick = { actions.editor = EditorTarget.New(actions.wantsList.takeIf { actions.tab == Tab.WANTS }) },
                        containerColor = Palette.Forest,
                        contentColor = Palette.OnForest,
                    ) { Icon(Icons.Rounded.Add, "Add something") }
                }
            },
        ) { padding ->
            Row(Modifier.fillMaxSize()) {
                if (wide) {
                    SideRail(actions, Modifier.padding(top = padding.calculateTopPadding()))
                    VerticalDivider(color = Palette.Line)
                }
                Box(Modifier.weight(1f).fillMaxHeight()) {
                    Content(actions, current, user, updater, PaddingValues(bottom = padding.calculateBottomPadding(), top = padding.calculateTopPadding()), wide)
                }
            }
        }

        actions.editor?.let { target ->
            ItemEditor(target = target, data = current, onClose = { actions.editor = null })
        }
        actions.savingFor?.let { itemId ->
            SavingSheet(initialItemId = itemId.ifEmpty { null }, data = current, onClose = { actions.savingFor = null })
        }
    }
}

@Composable
private fun Content(actions: AppActions, data: AppData, user: User, updater: Updater, padding: PaddingValues, wide: Boolean) {
    if (actions.giftLinkOpen) {
        GiftLinkScreen(data, user, padding, onClose = { actions.giftLinkOpen = false })
        return
    }
    when (actions.tab) {
        Tab.HOME -> HomeScreen(data, user, padding, wide)
        Tab.WANTS -> WantsScreen(data, padding, wide)
        Tab.SAVINGS -> SavingsScreen(data, padding, wide)
        Tab.SETTINGS -> SettingsScreen(data, user, updater, padding)
    }
}

private val tabIcons = mapOf(
    Tab.HOME to Icons.Outlined.Dashboard,
    Tab.WANTS to Icons.Outlined.Checklist,
    Tab.SAVINGS to Icons.Outlined.Savings,
    Tab.SETTINGS to Icons.Outlined.Settings,
)

@Composable
private fun BottomBar(actions: AppActions) {
    Column {
        HorizontalDivider(color = Palette.Line)
        NavigationBar(containerColor = Palette.Card, tonalElevation = 0.dp) {
            Tab.entries.forEach { tab ->
                NavigationBarItem(
                    selected = actions.tab == tab && !actions.giftLinkOpen,
                    onClick = { actions.go(tab) },
                    icon = { Icon(tabIcons.getValue(tab), null) },
                    label = { Text(tab.label) },
                    colors = NavigationBarItemDefaults.colors(indicatorColor = Palette.LimeSoft, selectedIconColor = Palette.Forest),
                )
            }
        }
    }
}

/** The unfolded Fold and tablets: a rail with the add and gift link buttons on top. */
@Composable
private fun SideRail(actions: AppActions, modifier: Modifier = Modifier) {
    NavigationRail(
        modifier = modifier.fillMaxHeight(),
        containerColor = Palette.Card,
        header = {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Spacer(Modifier.height(12.dp))
                Logo(word = false)
                Spacer(Modifier.height(18.dp))
                FloatingActionButton(
                    onClick = { actions.editor = EditorTarget.New(actions.wantsList.takeIf { actions.tab == Tab.WANTS }) },
                    containerColor = Palette.Forest,
                    contentColor = Palette.OnForest,
                ) { Icon(Icons.Rounded.Add, "Add something") }
                Spacer(Modifier.height(8.dp))
                NavigationRailItem(
                    selected = actions.giftLinkOpen,
                    onClick = { actions.giftLinkOpen = true },
                    icon = { Icon(Icons.Outlined.CardGiftcard, null, tint = Palette.Orange) },
                    label = { Text("Gift link") },
                    colors = NavigationRailItemDefaults.colors(indicatorColor = Palette.LimeSoft),
                )
            }
        },
    ) {
        Spacer(Modifier.height(12.dp))
        Tab.entries.forEach { tab ->
            NavigationRailItem(
                selected = actions.tab == tab && !actions.giftLinkOpen,
                onClick = { actions.go(tab) },
                icon = { Icon(tabIcons.getValue(tab), null) },
                label = { Text(tab.label) },
                colors = NavigationRailItemDefaults.colors(indicatorColor = Palette.LimeSoft, selectedIconColor = Palette.Forest),
            )
        }
    }
}

@Composable
private fun LoadingOrError(error: String?, onRetry: () -> Unit, onSignOut: () -> Unit) {
    Column(
        Modifier.fillMaxSize().statusBarsPadding().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center,
    ) {
        if (error == null) {
            CircularProgressIndicator(color = Palette.Forest, modifier = Modifier.size(32.dp))
            Spacer(Modifier.height(14.dp))
            Text("Opening your list…", color = Palette.Muted)
        } else {
            Text("Couldn’t load your list.", style = MaterialTheme.typography.headlineSmall)
            Spacer(Modifier.height(8.dp))
            Text(error, color = Palette.InkSoft, style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(18.dp))
            Button(onClick = onRetry) { Text("Try again") }
            TextButton(onClick = onSignOut) { Text("Sign out") }
        }
    }
}

/** Opens a web link in the browser. */
fun openLink(context: android.content.Context, url: String) {
    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
}

@Composable
fun rememberOpenLink(): (String) -> Unit {
    val context = LocalContext.current
    return remember(context) { { url: String -> openLink(context, url) } }
}

/** Standard page padding, wider on the unfolded screen, with room for the FAB. */
fun pagePadding(padding: PaddingValues, wide: Boolean) = PaddingValues(
    start = if (wide) 32.dp else 18.dp,
    end = if (wide) 32.dp else 18.dp,
    top = padding.calculateTopPadding() + if (wide) 28.dp else 18.dp,
    bottom = padding.calculateBottomPadding() + 96.dp,
)


@Composable
fun AddFab(text: String, onClick: () -> Unit) {
    ExtendedFloatingActionButton(onClick = onClick, containerColor = Palette.Forest, contentColor = Palette.OnForest) {
        Icon(Icons.Rounded.Add, null)
        Text(text, Modifier.padding(start = 8.dp))
    }
}
