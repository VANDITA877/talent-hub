package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.both;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.hamcrest.Matchers.nullValue;
import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertNotEquals;
import static org.testng.Assert.assertNotNull;
import static org.testng.Assert.assertTrue;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiConfig;
import dev.talenthub.apitests.support.ApiConfig.Credentials;
import dev.talenthub.apitests.support.TestData;
import io.restassured.http.Cookie;
import io.restassured.response.Response;
import java.util.List;
import java.util.Map;
import org.testng.annotations.Test;

public class AuthTest {
    private static final int EIGHT_HOURS = 8 * 60 * 60;
    private static final int MAX_FAILURES_PER_ACCOUNT = 10;

    @Test(description = "login returns the user (no secrets) and sets the session cookie")
    public void loginReturnsUserAndCookie() {
        Response response = Api.login(ApiConfig.ADMIN);

        response.then()
                .statusCode(200)
                .body(matchesJsonSchemaInClasspath("schemas/user.json")) // also: no passwordHash field
                .body("user.email", equalTo(ApiConfig.ADMIN.email()))
                .body("user.role", equalTo("admin"));
        assertNotNull(response.getCookie(Api.SESSION_COOKIE));
    }

    @Test(description = "the session cookie is HttpOnly, SameSite=Lax, expires in 8 hours")
    public void sessionCookieAttributes() {
        Cookie cookie = Api.login(ApiConfig.VIEWER).getDetailedCookie(Api.SESSION_COOKIE);

        assertTrue(cookie.isHttpOnly(), "HttpOnly: page JavaScript must not read it");
        assertEquals(cookie.getSameSite(), "Lax", "SameSite=Lax blocks cross-site requests (CSRF)");
        assertEquals(cookie.getPath(), "/");
        assertEquals(cookie.getMaxAge(), EIGHT_HOURS);
        assertEquals(cookie.isSecured(), ApiConfig.SECURE_COOKIE, "Secure flag (see api.secureCookie)");
        // 32 random bytes in base64url: long enough that guessing is hopeless.
        assertTrue(cookie.getValue().matches("[A-Za-z0-9_-]{43}"), "token format: " + cookie.getValue());
    }

    @Test(description = "email is matched in any case and with spaces around it")
    public void emailIsCaseInsensitive() {
        String messyEmail = "  " + ApiConfig.VIEWER.email().toUpperCase() + " ";
        Api.login(new Credentials(messyEmail, ApiConfig.VIEWER.password()))
                .then()
                .statusCode(200)
                .body("user.email", equalTo(ApiConfig.VIEWER.email()));
    }

    @Test(description = "wrong password and unknown email get the identical 401, and no cookie")
    public void failedLoginDoesNotRevealWhichEmailsExist() {
        Response wrongPassword = Api.login(new Credentials(ApiConfig.VIEWER.email(), "wrong-password"));
        Response unknownEmail = Api.login(new Credentials("nobody." + TestData.uniqueId() + "@api.test", "whatever"));

        for (Response response : new Response[] {wrongPassword, unknownEmail}) {
            response.then()
                    .statusCode(401)
                    .body(matchesJsonSchemaInClasspath("schemas/error.json"))
                    .body("error.code", equalTo("INVALID_CREDENTIALS"))
                    .header("Set-Cookie", nullValue());
        }
        assertEquals(unknownEmail.asString(), wrongPassword.asString(), "same body for both cases");
    }

    @Test(description = "login body is validated: bad email, extra field, overlong password")
    public void loginBodyIsValidated() {
        List<Map<String, String>> badBodies = List.of(
                Map.of("email", "not-an-email", "password", "x"),
                Map.of("email", ApiConfig.VIEWER.email(), "password", "x", "role", "admin"),
                Map.of("email", ApiConfig.VIEWER.email(), "password", "x".repeat(129)),
                Map.of("email", ApiConfig.VIEWER.email()));
        for (Map<String, String> body : badBodies) {
            Api.anonymous()
                    .body(body)
                    .post("/auth/login")
                    .then()
                    .statusCode(400)
                    .body("error.code", equalTo("VALIDATION_ERROR"));
        }
    }

    @Test(description = "login only accepts JSON (an HTML form post from another site is refused)")
    public void loginRequiresJson() {
        Api.anonymous()
                .contentType("application/x-www-form-urlencoded")
                .formParam("email", ApiConfig.VIEWER.email())
                .formParam("password", ApiConfig.VIEWER.password())
                .post("/auth/login")
                .then()
                .statusCode(415)
                .body("error.code", equalTo("UNSUPPORTED_MEDIA_TYPE"));
    }

    @Test(description = "/auth/me returns the logged-in user; without a session it is 401")
    public void meNeedsASession() {
        String token = Api.sessionFor(ApiConfig.VIEWER);
        Api.withSession(token)
                .get("/auth/me")
                .then()
                .statusCode(200)
                .body(matchesJsonSchemaInClasspath("schemas/user.json"))
                .body("user.role", equalTo("viewer"));

        Api.anonymous().get("/auth/me").then().statusCode(401).body("error.code", equalTo("UNAUTHENTICATED"));
    }

    @Test(description = "made-up or tampered tokens are rejected")
    public void forgedTokensAreRejected() {
        String real = Api.sessionFor(ApiConfig.VIEWER);
        char last = real.charAt(real.length() - 1);
        String tampered = real.substring(0, real.length() - 1) + (last == 'A' ? 'B' : 'A');

        for (String token : new String[] {"garbage", tampered}) {
            Api.withSession(token).get("/auth/me").then().statusCode(401);
        }
    }

    @Test(description = "logout ends the session on the server: a copied cookie stops working")
    public void logoutKillsTheSessionEverywhere() {
        String token = Api.sessionFor(ApiConfig.VIEWER);

        Response logout = Api.withSession(token).post("/auth/logout");
        logout.then().statusCode(204);
        Cookie cleared = logout.getDetailedCookie(Api.SESSION_COOKIE);
        assertTrue(cleared != null && cleared.getValue().isEmpty(), "logout tells the browser to drop the cookie");

        // Someone who copied the cookie before logout tries to use it.
        Api.withSession(token).get("/auth/me").then().statusCode(401);
    }

    @Test(description = "logout without a session is harmless")
    public void logoutWithoutSession() {
        Api.anonymous().post("/auth/logout").then().statusCode(204);
    }

    @Test(description = "logging in replaces any token the browser already had (session fixation)")
    public void loginReplacesExistingToken() {
        String planted = Api.sessionFor(ApiConfig.VIEWER);

        Response login = Api.withSession(planted)
                .body(Map.of("email", ApiConfig.VIEWER.email(), "password", ApiConfig.VIEWER.password()))
                .post("/auth/login");
        login.then().statusCode(200);
        String fresh = login.getCookie(Api.SESSION_COOKIE);

        assertNotEquals(fresh, planted);
        Api.withSession(planted).get("/auth/me").then().statusCode(401);
        Api.withSession(fresh).get("/auth/me").then().statusCode(200);
    }

    @Test(description = "after 10 failures on one account, the 11th attempt is blocked with Retry-After")
    public void bruteForceIsRateLimited() {
        // A fresh email, so this test never locks out the demo users other tests log in as.
        Credentials target = new Credentials("victim." + TestData.uniqueId() + "@api.test", "guess");
        for (int i = 1; i <= MAX_FAILURES_PER_ACCOUNT; i++) {
            Api.login(target).then().statusCode(401);
        }

        Api.login(target)
                .then()
                .statusCode(429)
                .body("error.code", equalTo("TOO_MANY_ATTEMPTS"))
                .header("Retry-After", Integer::parseInt, both(greaterThan(0)).and(lessThanOrEqualTo(15 * 60)));

        // The block is per account: other accounts from the same machine still get through.
        Api.login(ApiConfig.VIEWER).then().statusCode(200);
    }
}
