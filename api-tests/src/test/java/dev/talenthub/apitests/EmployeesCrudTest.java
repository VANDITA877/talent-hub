package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.equalTo;
import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertTrue;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiTest;
import dev.talenthub.apitests.support.Employee;
import dev.talenthub.apitests.support.TestData;
import io.restassured.response.Response;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.testng.annotations.Test;

public class EmployeesCrudTest extends ApiTest {

    @Test(description = "create returns 201, a Location header and the stored employee")
    public void createEmployee201() {
        Map<String, Object> body = TestData.employee();
        body.remove("status"); // optional: defaults to active
        body.put("hireDate", "2024-02-29"); // a leap day: must come back exactly, no timezone shift
        String email = (String) body.get("email");
        body.put("email", "  " + email.toUpperCase() + "  ");
        body.put("firstName", "  Priya  ");

        Response response = Api.withSession(admin).body(body).post("/employees");
        String id = response.path("id");
        if (id != null) deleteAfterClass(id); // before any assertion, so a failing test still cleans up

        response.then()
                .statusCode(201)
                .body(matchesJsonSchemaInClasspath("schemas/employee.json"))
                .header("Location", endsWith("/employees/" + id));
        Employee created = response.as(Employee.class);
        assertEquals(created.email(), email, "email trimmed and lowercased");
        assertEquals(created.firstName(), "Priya", "names trimmed");
        assertEquals(created.status(), "active", "status defaults to active");
        assertEquals(created.hireDate(), "2024-02-29");
        assertEquals(created.createdAt(), created.updatedAt());
    }

    @Test(description = "get by id returns exactly what create returned")
    public void getById() {
        Employee created = createEmployee();
        Employee fetched = Api.withSession(admin).get("/employees/" + created.id())
                .then().statusCode(200).extract().as(Employee.class);
        assertEquals(fetched, created);
    }

    @Test(description = "an unknown or malformed id is 404, never a 500")
    public void unknownIdIs404() {
        for (String id : new String[] {UUID.randomUUID().toString(), "not-a-uuid", "1' OR '1'='1"}) {
            Api.withSession(admin).get("/employees/" + id)
                    .then()
                    .statusCode(404)
                    .body(matchesJsonSchemaInClasspath("schemas/error.json"))
                    .body("error.code", equalTo("EMPLOYEE_NOT_FOUND"));
        }
    }

    @Test(description = "a second employee with the same email, in another case, is 409")
    public void duplicateEmailIs409() {
        Employee first = createEmployee();
        Map<String, Object> body = TestData.employee();
        body.put("email", first.email().toUpperCase());

        Api.withSession(admin).body(body).post("/employees")
                .then().statusCode(409).body("error.code", equalTo("EMAIL_TAKEN"));
    }

    @Test(description = "patch changes only the sent fields and moves updatedAt")
    public void patchChangesOnlySentFields() {
        Employee before = createEmployee();

        Employee after = Api.withSession(admin)
                .body(Map.of("jobTitle", "Senior QA Engineer", "status", "inactive"))
                .patch("/employees/" + before.id())
                .then().statusCode(200).body(matchesJsonSchemaInClasspath("schemas/employee.json"))
                .extract().as(Employee.class);

        assertEquals(after.jobTitle(), "Senior QA Engineer");
        assertEquals(after.status(), "inactive");
        Employee expectedUntouched = new Employee(before.id(), before.firstName(), before.lastName(), before.email(),
                before.department(), "Senior QA Engineer", "inactive", before.hireDate(), before.createdAt(),
                after.updatedAt());
        assertEquals(after, expectedUntouched, "other fields untouched");
        assertTrue(Instant.parse(after.updatedAt()).isAfter(Instant.parse(before.updatedAt())), "updatedAt moved");
    }

    @Test(description = "patch to an email another employee has is 409")
    public void patchToTakenEmailIs409() {
        Employee taken = createEmployee();
        Employee other = createEmployee();

        Api.withSession(admin).body(Map.of("email", taken.email().toUpperCase()))
                .patch("/employees/" + other.id())
                .then().statusCode(409).body("error.code", equalTo("EMAIL_TAKEN"));
    }

    @Test(description = "patch of an unknown employee is 404")
    public void patchUnknownIs404() {
        Api.withSession(admin).body(Map.of("jobTitle", "Ghost"))
                .patch("/employees/" + UUID.randomUUID())
                .then().statusCode(404).body("error.code", equalTo("EMPLOYEE_NOT_FOUND"));
    }

    @Test(description = "delete is 204 with no body; after that the employee is gone")
    public void deleteEmployee() {
        Employee employee = createEmployee();
        String path = "/employees/" + employee.id();

        Api.withSession(admin).delete(path).then().statusCode(204).body(emptyString());
        Api.withSession(admin).get(path).then().statusCode(404);
        Api.withSession(admin).delete(path).then().statusCode(404); // deleting twice is not an error 500
    }
}
