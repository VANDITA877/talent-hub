package dev.talenthub.apitests;

import static org.hamcrest.Matchers.equalTo;
import static org.testng.Assert.assertEquals;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiTest;
import dev.talenthub.apitests.support.Employee;
import dev.talenthub.apitests.support.TestData;
import java.util.Map;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;

// 401 = not logged in. 403 = logged in, but this role may not do it.
public class RolesTest extends ApiTest {
    private Employee existing;

    @BeforeClass(dependsOnMethods = "logIn")
    public void arrange() {
        existing = createEmployee();
    }

    @Test(description = "a viewer can read: list, one employee, departments")
    public void viewerCanRead() {
        Api.withSession(viewer).get("/employees").then().statusCode(200);
        Api.withSession(viewer).get("/employees/" + existing.id()).then().statusCode(200);
        Api.withSession(viewer).get("/departments").then().statusCode(200);
    }

    @Test(description = "a viewer cannot create, edit or delete, and nothing changes")
    public void viewerCannotWrite() {
        Api.withSession(viewer).body(TestData.employee()).post("/employees")
                .then().statusCode(403).body("error.code", equalTo("FORBIDDEN"));
        Api.withSession(viewer).body(Map.of("jobTitle", "Hacked")).patch("/employees/" + existing.id())
                .then().statusCode(403).body("error.code", equalTo("FORBIDDEN"));
        Api.withSession(viewer).delete("/employees/" + existing.id())
                .then().statusCode(403).body("error.code", equalTo("FORBIDDEN"));

        Employee after = Api.withSession(admin).get("/employees/" + existing.id()).as(Employee.class);
        assertEquals(after, existing, "the record is untouched");
    }

    @Test(description = "without a session every employee route is 401")
    public void anonymousIsRejected() {
        Api.anonymous().get("/employees").then().statusCode(401).body("error.code", equalTo("UNAUTHENTICATED"));
        Api.anonymous().get("/employees/" + existing.id()).then().statusCode(401);
        Api.anonymous().get("/departments").then().statusCode(401);
        Api.anonymous().body(TestData.employee()).post("/employees").then().statusCode(401);
        Api.anonymous().body(Map.of("jobTitle", "Hacked")).patch("/employees/" + existing.id()).then().statusCode(401);
        Api.anonymous().delete("/employees/" + existing.id()).then().statusCode(401);
    }
}
