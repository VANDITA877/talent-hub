package dev.talenthub.apitests.support;

import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.is;

import io.restassured.response.Response;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.testng.annotations.AfterClass;
import org.testng.annotations.BeforeClass;

// Base class: logs in once per test class and deletes every employee the class created,
// even when tests fail, so runs never leave data behind.
public abstract class ApiTest {
    protected String admin;
    protected String viewer;

    private final List<String> createdIds = new CopyOnWriteArrayList<>();

    @BeforeClass(alwaysRun = true)
    public void logIn() {
        admin = Api.sessionFor(ApiConfig.ADMIN);
        viewer = Api.sessionFor(ApiConfig.VIEWER);
    }

    // Arrange step for tests that need an employee to exist. Fails loudly if it cannot.
    protected Employee createEmployee(Map<String, Object> body) {
        Response response = Api.withSession(admin).body(body).post("/employees");
        response.then().statusCode(201);
        Employee employee = response.as(Employee.class);
        createdIds.add(employee.id());
        return employee;
    }

    protected Employee createEmployee() {
        return createEmployee(TestData.employee());
    }

    // For tests that create through the request under test instead of createEmployee().
    protected void deleteAfterClass(String id) {
        createdIds.add(id);
    }

    @AfterClass(alwaysRun = true)
    public void deleteCreatedEmployees() {
        if (admin == null) return; // login failed; nothing was created
        for (String id : createdIds) {
            // 404 is fine: the test itself may have deleted it.
            Api.withSession(admin).delete("/employees/" + id).then().statusCode(anyOf(is(204), is(404)));
        }
    }
}
