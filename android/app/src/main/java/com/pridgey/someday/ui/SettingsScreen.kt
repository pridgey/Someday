package com.pridgey.someday.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Key
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.CURRENCIES
import com.pridgey.someday.data.UpdateState
import com.pridgey.someday.data.Updater
import com.pridgey.someday.data.User

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(data: AppData, user: User, updater: Updater, padding: PaddingValues) {
    val actions = LocalActions.current
    val confirm = rememberConfirm()
    var name by rememberSaveable(user.name) { mutableStateOf(user.name) }
    var currencyMenu by remember { mutableStateOf(false) }
    var oldPassword by rememberSaveable { mutableStateOf("") }
    var newPassword by rememberSaveable { mutableStateOf("") }
    var showUpdate by remember { mutableStateOf(false) }

    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = pagePadding(padding, wide = false),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        item { PageHeader("Settings", "Make it", "yours.") }

        item {
            SomedayCard(Modifier.fillMaxWidth().widthIn(max = 720.dp)) {
                SectionTitle("You", icon = Icons.Outlined.Person)
                Spacer(Modifier.height(8.dp))
                Text(user.email, color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = name, onValueChange = { name = it.take(60) }, label = { Text("First name") },
                    supportingText = { Text("Gift pages say “${name.trim().ifEmpty { "Someone" }.split(" ").first()}’s wishlist”.") },
                    singleLine = true, modifier = Modifier.fillMaxWidth(),
                )
                if (name.trim() != user.name && name.isNotBlank()) {
                    Button(onClick = { actions.run("Name saved.") { actions.repo.updateName(name) } }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) { Text("Save name") }
                }
                Spacer(Modifier.height(12.dp))
                ExposedDropdownMenuBox(currencyMenu, { currencyMenu = it }) {
                    OutlinedTextField(
                        value = data.settings.currency, onValueChange = {}, readOnly = true, label = { Text("Currency") },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(currencyMenu) },
                        modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable),
                    )
                    ExposedDropdownMenu(currencyMenu, { currencyMenu = false }) {
                        CURRENCIES.forEach { (c, label) ->
                            DropdownMenuItem({ Text("$c · $label") }, {
                                currencyMenu = false
                                if (c != data.settings.currency) actions.run("Currency set to $c.") { actions.repo.updateSettings(data.settings.copy(currency = c)) }
                            })
                        }
                    }
                }
            }
        }

        item {
            SomedayCard(Modifier.fillMaxWidth().widthIn(max = 720.dp)) {
                SectionTitle("Gift links", icon = Icons.Outlined.CardGiftcard)
                Spacer(Modifier.height(8.dp))
                Text("Every gift link you’ve shared uses the same private key. Reset it and all of them stop working at once.", color = Palette.InkSoft, style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(onClick = { actions.giftLinkOpen = true }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) { Text("Make a gift link") }
                    OutlinedButton(onClick = {
                        confirm.ask("Reset gift links?", "Every link you’ve sent stops working. Claims people made stay, and you can make new links straight away.", "Reset links") {
                            actions.run("Old links switched off. New ones are ready.") { actions.repo.regenerateShareKey() }
                        }
                    }) { Text("Reset links") }
                }
            }
        }

        item {
            SomedayCard(Modifier.fillMaxWidth().widthIn(max = 720.dp)) {
                SectionTitle("Password", icon = Icons.Outlined.Key)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = oldPassword, onValueChange = { oldPassword = it }, label = { Text("Current password") }, singleLine = true,
                    visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = newPassword, onValueChange = { newPassword = it }, label = { Text("New password") }, singleLine = true,
                    supportingText = { Text("At least 8 characters") },
                    visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedButton(
                    enabled = oldPassword.isNotEmpty() && newPassword.length >= 8,
                    onClick = {
                        actions.run("Password changed.", after = { if (it) { oldPassword = ""; newPassword = "" } }) {
                            actions.repo.changePassword(oldPassword, newPassword)
                        }
                    },
                ) { Text("Change password") }
            }
        }

        item {
            SomedayCard(Modifier.fillMaxWidth().widthIn(max = 720.dp)) {
                SectionTitle("This app", icon = Icons.Outlined.SystemUpdate)
                Spacer(Modifier.height(8.dp))
                val context = androidx.compose.ui.platform.LocalContext.current
                val version = remember { runCatching { context.packageManager.getPackageInfo(context.packageName, 0).versionName }.getOrNull() ?: "" }
                Text("Someday for Android · $version", color = Palette.InkSoft, style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(onClick = { updater.startCheck(); showUpdate = true }, enabled = updater.state !is UpdateState.Checking) {
                        Text("Check for updates")
                    }
                    OutlinedButton(onClick = {
                        confirm.ask("Sign out?", "Your list stays safe on the server. Sign back in any time.", "Sign out", danger = false) { actions.repo.signOut() }
                    }) {
                        Icon(Icons.AutoMirrored.Outlined.Logout, null)
                        Text("  Sign out")
                    }
                }
            }
        }
    }
    confirm.Render()

    val state = updater.state
    if (showUpdate && state !is UpdateState.Idle && state !is UpdateState.Checking) {
        UpdateDialog(updater, onClose = { showUpdate = false; updater.dismiss() })
    }
}
