package dev.talenthub.apitests.support;

import static io.restassured.RestAssured.given;

import dev.talenthub.apitests.support.ApiConfig.Credentials;
import io.restassured.RestAssured;
import io.restassured.builder.RequestSpecBuilder;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.Map;

// Starting points for every request. Tests only say what is special about their request.
public final class Api {
    public static final String SESSION_COOKIE = "th_session";

    static {
        // A failing test prints the full request and response, so the reason is in the log.
        RestAssured.enableLoggingOfRequestAndResponseIfValidationFails();
    }

    private static final RequestSpecification BASE = new RequestSpecBuilder()
            .setBaseUri(ApiConfig.BASE_URL)
            .setContentType(ContentType.JSON)
            .setAccept(ContentType.JSON)
            .build();

    // No cookie: a visitor who is not logged in.
    public static RequestSpecification anonymous() {
        return given().spec(BASE);
    }

    // Sends the session cookie, like a logged-in browser does.
    public static RequestSpecification withSession(String token) {
        return anonymous().cookie(SESSION_COOKIE, token);
    }

    public static Response login(Credentials credentials) {
        return anonymous()
                .body(Map.of("email", credentials.email(), "password", credentials.password()))
                .post("/auth/login");
    }

    // Logs in and returns just the session token (the cookie value).
    public static String sessionFor(Credentials credentials) {
        Response response = login(credentials);
        response.then().statusCode(200);
        return response.getCookie(SESSION_COOKIE);
    }

    private Api() {}
}
