package dev.talenthub.apitests.support;

// An employee as the API returns it. Jackson fails on any field not listed here, so a response
// that leaks an extra field (say, snake_case "first_name") fails the test instead of passing quietly.
public record Employee(
        String id,
        String firstName,
        String lastName,
        String email,
        String department,
        String jobTitle,
        String status,
        String hireDate,
        String createdAt,
        String updatedAt) {}
