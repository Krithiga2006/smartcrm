
package com.smartcrm.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class LeadRequest {

    @NotBlank(message = "First name is required")
    @Size(max = 50, message = "First name cannot exceed 50 characters")
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Size(max = 50, message = "Last name cannot exceed 50 characters")
    private String lastName;

    @NotBlank(message = "Email is required")
    @Email(message = "Enter a valid email address")
    @Size(max = 150, message = "Email cannot exceed 150 characters")
    private String email;

    @Size(max = 20, message = "Phone cannot exceed 20 characters")
    private String phone;

    @Size(max = 100, message = "Company cannot exceed 100 characters")
    private String company;

    @Size(max = 50, message = "Source cannot exceed 50 characters")
    private String source;

    @Size(max = 100, message = "Job title cannot exceed 100 characters")
private String jobTitle;

private String engagementLevel;

private java.time.LocalDateTime lastActivityAt;
    // Getters and setters

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getCompany() {
        return company;
    }

    public void setCompany(String company) {
        this.company = company;
    }

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getJobTitle() {
    return jobTitle;
}

public void setJobTitle(String jobTitle) {
    this.jobTitle = jobTitle;
}

public String getEngagementLevel() {
    return engagementLevel;
}

public void setEngagementLevel(String engagementLevel) {
    this.engagementLevel = engagementLevel;
}

public java.time.LocalDateTime getLastActivityAt() {
    return lastActivityAt;
}

public void setLastActivityAt(java.time.LocalDateTime lastActivityAt) {
    this.lastActivityAt = lastActivityAt;
}
}
