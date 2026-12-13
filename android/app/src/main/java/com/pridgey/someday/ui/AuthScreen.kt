package com.pridgey.someday.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.pridgey.someday.data.SomedayRepository
import com.pridgey.someday.data.friendlyError
import kotlinx.coroutines.launch

private enum class AuthMode { SIGN_IN, SIGN_UP, RESET }

@Composable
fun AuthScreen(repo: SomedayRepository) {
    var mode by rememberSaveable { mutableStateOf(AuthMode.SIGN_IN) }
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var notice by rememberSaveable { mutableStateOf<String?>(null) }
    var busy by rememberSaveable { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun switch(to: AuthMode) {
        mode = to
        error = null
        notice = null
    }

    fun submit() {
        error = null
        if (email.isBlank()) return run { error = "Enter your email." }
        if (mode == AuthMode.SIGN_UP && name.isBlank()) return run { error = "Add your first name. People see it on your gift links." }
        if (mode != AuthMode.RESET && password.length < 8) return run { error = "Passwords are at least 8 characters." }
        busy = true
        scope.launch {
            try {
                when (mode) {
                    AuthMode.SIGN_IN -> repo.signIn(email, password)
                    AuthMode.SIGN_UP -> repo.signUp(name, email, password)
                    AuthMode.RESET -> {
                        repo.requestPasswordReset(email)
                        notice = "Check your inbox. If there’s an account for $email, a reset link is on its way."
                    }
                }
            } catch (e: Throwable) {
                error = friendlyError(e)
            } finally {
                busy = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(Modifier.widthIn(max = 440.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Spacer(Modifier.height(24.dp))
            Logo()
            Spacer(Modifier.height(18.dp))
            Text(
                buildAnnotatedString {
                    when (mode) {
                        AuthMode.SIGN_IN -> { append("Welcome "); withStyle(SpanStyle(fontStyle = FontStyle.Italic, color = Palette.ForestLight)) { append("back.") } }
                        AuthMode.SIGN_UP -> { append("Start your "); withStyle(SpanStyle(fontStyle = FontStyle.Italic, color = Palette.ForestLight)) { append("list.") } }
                        AuthMode.RESET -> { append("Reset your "); withStyle(SpanStyle(fontStyle = FontStyle.Italic, color = Palette.ForestLight)) { append("password.") } }
                    }
                },
                style = MaterialTheme.typography.displaySmall,
            )
            Text(
                when (mode) {
                    AuthMode.SIGN_IN -> "Sign in to see your wants, lists and savings."
                    AuthMode.SIGN_UP -> "Everything you want someday, and an easy answer when people ask."
                    AuthMode.RESET -> "We’ll email you a link to choose a new one."
                },
                color = Palette.InkSoft,
            )
            if (mode == AuthMode.SIGN_UP) {
                OutlinedTextField(
                    value = name, onValueChange = { name = it }, label = { Text("First name") }, singleLine = true,
                    modifier = Modifier.fillMaxWidth(), keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                )
            }
            OutlinedTextField(
                value = email, onValueChange = { email = it }, label = { Text("Email") }, singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = if (mode == AuthMode.RESET) ImeAction.Done else ImeAction.Next),
            )
            if (mode != AuthMode.RESET) {
                OutlinedTextField(
                    value = password, onValueChange = { password = it }, label = { Text("Password") }, singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                    supportingText = if (mode == AuthMode.SIGN_UP) ({ Text("At least 8 characters") }) else null,
                )
            }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium) }
            notice?.let { Text(it, color = Palette.Forest, style = MaterialTheme.typography.bodyMedium) }
            Button(
                onClick = ::submit,
                enabled = !busy,
                modifier = Modifier.fillMaxWidth().height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest),
            ) {
                if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Palette.OnForest, strokeWidth = 2.dp)
                else Text(when (mode) { AuthMode.SIGN_IN -> "Sign in"; AuthMode.SIGN_UP -> "Create account"; AuthMode.RESET -> "Send reset link" })
            }
            when (mode) {
                AuthMode.SIGN_IN -> {
                    TextButton(onClick = { switch(AuthMode.RESET) }) { Text("Forgot it?") }
                    TextButton(onClick = { switch(AuthMode.SIGN_UP) }) { Text("New here? Create an account") }
                }
                else -> TextButton(onClick = { switch(AuthMode.SIGN_IN) }) { Text("I have an account — sign in") }
            }
        }
    }
}
