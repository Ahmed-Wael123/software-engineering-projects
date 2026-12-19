namespace Sms.Web.Common;

public static class ValidationMessages
{
    public const string Required = "This field is required.";
    public const string InvalidFullName = "Please enter a valid full name.";
    public const string InvalidEmail = "Please enter a valid email address.";
    public const string InvalidPhone = "Please enter a valid phone number.";
    public const string InvalidDepartment = "Please enter a valid department.";
    public const string DuplicateEmail = "An account with this email already exists.";
    public const string InvalidRequest = "The submitted request is invalid.";
    public const string DuplicateCode = "A course with this code already exists.";
    public const string DuplicateEnrollment = "This student is already enrolled in this course.";
    public const string DuplicateAttendance = "Attendance already recorded for this date.";
    public const string DuplicateGrade = "Grade already entered for this type.";
    public const string InvalidScore = "Score must be between 0 and 100.";
    public const string FutureAttendanceDate = "Attendance date cannot be in the future.";
    public const string Unauthorized = "You do not have permission to perform this action.";
    public const string NotFound = "The requested resource was not found.";
}
