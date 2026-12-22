package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

public class CourierPage {
    private WebDriver driver;
    private WebDriverWait wait;

    private By startDeliveryButton = By.cssSelector("button.st[data-s='on_the_way']");
    private By markDeliveredButton = By.cssSelector("button.st[data-s='delivered']");

    private static final int STEP_DELAY_MS = 500;

    public CourierPage(WebDriver driver, WebDriverWait wait) {
        this.driver = driver;
        this.wait = wait;
    }

    private void pause() {
        try {
            Thread.sleep(STEP_DELAY_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public void openCourierOrders() {
        driver.get("http://localhost:3000/#/delivery");
        pause();
    }

    public void startDelivery() {
        wait.until(ExpectedConditions.elementToBeClickable(startDeliveryButton)).click();
        pause();
    }

    public void markDelivered() {
        wait.until(ExpectedConditions.elementToBeClickable(markDeliveredButton)).click();
        pause();
    }

    public boolean isStatusTextPresent(String statusText) {
        By statusLocator = By.xpath("//span[contains(@class,'badge') and normalize-space()='" + statusText + "']");
        return wait.until(ExpectedConditions.visibilityOfElementLocated(statusLocator)).isDisplayed();
    }
}
